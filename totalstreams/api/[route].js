import { getCache } from "@vercel/functions";

// Vercel function behind /api/*. It keeps the RapidAPI key on the server:
// set RAPIDAPI_KEY in Vercel's environment variables (or .env.local for `npm run dev`).
const HOST = "spotify23.p.rapidapi.com";

// Turn away malformed requests before they use up the RapidAPI quota.
// Extra parameters are refused too, as each new address would skip the saved answers.
const PARAMS = { search: "q" }; // every other route takes an id
const isId = (id) => typeof id === "string" && /^[A-Za-z0-9]{22}$/.test(id);
const isSearch = (q) => typeof q === "string" && q.trim() && q.length <= 100;

const routes = {
  artistoverview: ({ id }) => isId(id) && ["artist_overview", { id }],
  artistalbums: ({ id }) => isId(id) && ["artist_albums", { id, offset: "0", limit: "100" }],
  album: ({ id }) => isId(id) && ["album_tracks", { id, offset: "0", limit: "300" }],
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

// RapidAPI says with each answer how many lookups are left. Kept for the admin page (see usage.js).
const keepLookups = async ({ headers }) => {
  const [limit, left, seconds] = ["limit", "remaining", "reset"].map((name) => Number.parseInt(headers.get(`x-ratelimit-requests-${name}`), 10));
  if (!Number.isFinite(left)) return;
  const at = Date.now();
  const lookups = { left, limit: Number.isFinite(limit) ? limit : null, resets: Number.isFinite(seconds) ? at + seconds * 1000 : null, at };
  await getCache().set("lookups", lookups, { ttl: 40 * 24 * 60 * 60 }).catch(() => {});
};

export default async function handler(req, res) {
  const { route, ...query } = req.query;
  if (!Object.hasOwn(routes, route)) {
    return res.status(404).json({ error: "Not found" });
  }

  const isExpected = Object.keys(query).every((name) => name === (PARAMS[route] ?? "id"));
  const target = isExpected && routes[route](query);
  if (!target) {
    return res.status(400).json({ error: route === "search" ? "A valid q is required" : "A valid id is required" });
  }

  const key = process.env.RAPIDAPI_KEY;
  if (!key) {
    console.error("RAPIDAPI_KEY is not set");
    return res.status(500).json({ error: "Server is not configured" });
  }

  const [endpoint, params] = target;
  try {
    const upstream = await fetch(`https://${HOST}/${endpoint}/?${new URLSearchParams(params)}`, {
      headers: { "x-rapidapi-key": key, "x-rapidapi-host": HOST },
      signal: AbortSignal.timeout(9000),
    });
    await keepLookups(upstream);
    if (!upstream.ok) throw new Error(`RapidAPI answered ${upstream.status}`);
    const data = await upstream.json();

    // Vercel reuses each answer for a week, so visitors share RapidAPI calls, and each
    // visitor's browser keeps its own copy for a day.
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400");
    return res.status(200).json(data);
  } catch (error) {
    console.error(`${endpoint}: ${error.message}`);
    return res.status(502).json({ error: "Failed to fetch data" });
  }
}
