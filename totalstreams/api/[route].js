import { getCache } from "@vercel/functions";
import daily from "./_daily.js";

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

// Vercel's own saved answers start over with every upload of the site. Albums are asked for the most, by the album
// pages and Discover, so theirs are kept here too, and each album uses one lookup a week at most.
const KEPT = 7 * 24 * 60 * 60; // Seconds
const albumKey = (id) => `album-${id}`;

export default async function handler(req, res) {
  const { route, ...query } = req.query;
  if (route === "daily" && Object.keys(query).length === 0) return daily(res); // Free, and not from RapidAPI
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
  const isAlbum = route === "album";
  // Vercel reuses each answer for a week, so visitors share RapidAPI calls, and each
  // visitor's browser keeps its own copy for a day.
  const answer = (data, age = 0) => {
    const left = Math.max(KEPT - age, 60);
    res.setHeader("Cache-Control", `public, max-age=${Math.min(86400, left)}, s-maxage=${left}, stale-while-revalidate=86400`);
    return res.status(200).json(data);
  };
  const kept = isAlbum && (await getCache().get(albumKey(query.id)).catch(() => null));
  if (kept?.data) return answer(kept.data, Math.floor((Date.now() - kept.at) / 1000));

  try {
    const upstream = await fetch(`https://${HOST}/${endpoint}/?${new URLSearchParams(params)}`, {
      headers: { "x-rapidapi-key": key, "x-rapidapi-host": HOST },
      signal: AbortSignal.timeout(9000),
    });
    await keepLookups(upstream);
    if (!upstream.ok) throw new Error(`RapidAPI answered ${upstream.status}`);
    const data = await upstream.json();
    if (isAlbum && data.data?.album?.tracks) {
      await getCache().set(albumKey(query.id), { data, at: Date.now() }, { ttl: KEPT }).catch(() => {});
    }
    return answer(data);
  } catch (error) {
    console.error(`${endpoint}: ${error.message}`);
    return res.status(502).json({ error: "Failed to fetch data" });
  }
}
