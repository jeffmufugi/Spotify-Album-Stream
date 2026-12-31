import { getCache } from "@vercel/functions";

// Asks RapidAPI, which has a monthly limit. The key stays on the server.
const HOST = "spotify23.p.rapidapi.com";

// RapidAPI says with each answer how many lookups are left. Kept for the admin page (see usage.js).
const keepLookups = async ({ headers }) => {
  const [limit, left, seconds] = ["limit", "remaining", "reset"].map((name) => Number.parseInt(headers.get(`x-ratelimit-requests-${name}`), 10));
  if (!Number.isFinite(left)) return;
  const at = Date.now();
  const lookups = { left, limit: Number.isFinite(limit) ? limit : null, resets: Number.isFinite(seconds) ? at + seconds * 1000 : null, at };
  await getCache().set("lookups", lookups, { ttl: 40 * 24 * 60 * 60 }).catch(() => {});
};

export const askSpotify = async (endpoint, params) => {
  const upstream = await fetch(`https://${HOST}/${endpoint}/?${new URLSearchParams(params)}`, {
    headers: { "x-rapidapi-key": process.env.RAPIDAPI_KEY, "x-rapidapi-host": HOST },
    signal: AbortSignal.timeout(9000),
  });
  await keepLookups(upstream);
  if (!upstream.ok) throw new Error(`RapidAPI answered ${upstream.status}`);
  return upstream.json();
};

// Vercel's own saved answers start over with every upload of the site. Albums are asked for the most, by the album
// pages and Discover, so theirs are kept here too, and each album uses one lookup a week at most.
export const KEPT = 7 * 24 * 60 * 60; // Seconds
const albumKey = (id) => `album-${id}`;
export const albumParams = (id) => ["album_tracks", { id, offset: "0", limit: "300" }];
export const keptAlbum = (id) => getCache().get(albumKey(id)).catch(() => null);
export const keepAlbum = async (id, data) => {
  if (data.data?.album?.tracks) await getCache().set(albumKey(id), { data, at: Date.now() }, { ttl: KEPT }).catch(() => {});
};
