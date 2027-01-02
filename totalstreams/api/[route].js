import daily from "./_daily.js";
import events from "./_events.js";
import { freeAnswer } from "./_freeArtist.js";
import { takeFree, takeLookup } from "./_limits.js";
import places from "./_places.js";
import { KEPT, albumParams, askSpotify, keepAnswer, keptAnswer } from "./_spotify.js";

// Vercel function behind /api/*. It keeps the RapidAPI key on the server:
// set RAPIDAPI_KEY in Vercel's environment variables (or .env.local for `npm run dev`).

// Turn away malformed requests before they use up the RapidAPI quota.
// Extra parameters are refused too, as each new address would skip the saved answers.
const PARAMS = { search: "q" }; // every other route takes an id
const isId = (id) => typeof id === "string" && /^[A-Za-z0-9]{22}$/.test(id);
const isSearch = (q) => typeof q === "string" && q.trim() && q.length <= 100;

const FREE = 6 * 60 * 60; // Seconds an answer from the free lists is reused

const routes = {
  artistoverview: ({ id }) => isId(id) && ["artist_overview", { id }],
  artistalbums: ({ id }) => isId(id) && ["artist_albums", { id, offset: "0", limit: "100" }],
  album: ({ id }) => isId(id) && albumParams(id),
  albummeta: ({ id }) => isId(id) && ["album_metadata", { id }],
  search: ({ q }) =>
    isSearch(q) && [
      "search",
      {
        q: q.trim().toLowerCase(),
        type: "albums, artists",
        offset: "0",
        limit: "20",
        numberOfTopResults: "20",
      },
    ],
};

export default async function handler(req, res) {
  const { route, ...query } = req.query;
  if (route === "daily" && Object.keys(query).length === 0) return daily(res);
  if (route === "places" && Object.keys(query).length === 0) return places(res);
  if (route === "events") return events(query, res);
  if (!Object.hasOwn(routes, route)) {
    return res.status(404).json({ error: "Not found" });
  }

  const isExpected = Object.keys(query).every((name) => name === (PARAMS[route] ?? "id"));
  const target = isExpected && routes[route](query);
  if (!target) {
    return res.status(400).json({ error: route === "search" ? "A valid q is required" : "A valid id is required" });
  }

  if (!process.env.RAPIDAPI_KEY) {
    console.error("RAPIDAPI_KEY is not set");
    return res.status(500).json({ error: "Server is not configured" });
  }

  const [endpoint, params] = target;
  const value = query[PARAMS[route] ?? "id"];
  // Vercel reuses each answer for a week, so visitors share RapidAPI calls, and each
  // visitor's browser keeps its own copy for a day.
  const answer = (data, age = 0) => {
    const left = Math.max(KEPT - age, 60);
    res.setHeader("Cache-Control", `public, max-age=${Math.min(86400, left)}, s-maxage=${left}, stale-while-revalidate=86400`);
    return res.status(200).json(data);
  };
  const kept = await keptAnswer(route, value);
  if (kept?.data) return answer(kept.data, Math.floor((Date.now() - kept.at) / 1000));

  const isAllowed = await takeLookup(req.headers);
  if (isAllowed) {
    try {
      const data = await askSpotify(endpoint, params);
      await keepAnswer(route, value, data);
      return answer(data);
    } catch (error) {
      console.error(`${endpoint}: ${error.message}`);
    }
  }
  if (await takeFree(req.headers)) {
    const free = await freeAnswer(route, value).catch((reason) => console.error(reason.message));
    if (free) return answer(free, KEPT - FREE);
    return res.status(502).json({ error: "Failed to fetch data" });
  }
  res.setHeader("Cache-Control", "no-store"); // Or everyone would get one visitor's refusal
  return res.status(429).json({ error: "Too many lookups. Try again later." });
}
