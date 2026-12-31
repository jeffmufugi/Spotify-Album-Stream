import { getCache } from "@vercel/functions";
import { albumParams, askSpotify, keepAlbum, keptAlbum } from "./_spotify.js";

// The latest day's streams of an album that Kworb doesn't list yet: its Spotify total, checked once a day at most,
// against the check before. Each check is one lookup, so only the number one album gets this.
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const WAIT = 23 * HOUR;
const SOONEST = 18 * HOUR; // Closer checks can't tell what a whole day brought
const SPARE = 15; // Lookups left alone, for the weekly chart
const KEEP = 14 * 24 * 60 * 60; // Seconds

export const totalOf = (data) => (data?.data?.album?.tracks?.items ?? []).reduce((sum, { track }) => sum + (Number(track.playcount) || 0), 0);

// What to remember after a check. After more than a day, it's the average day.
export const compare = ({ base, daily = null }, total, now) => {
  if (!base) return { base: { total, at: now }, daily };
  const passed = now - base.at;
  if (total <= base.total || passed < SOONEST) return { base, daily };
  const streams = Math.round((total - base.total) / Math.max(1, Math.round(passed / DAY)));
  return { base: { total, at: now }, daily: { streams, updated: new Date(now).toISOString().slice(0, 10) } };
};

export default async function ownDaily(id, now = Date.now()) {
  const cache = getCache();
  const key = `own-daily-${id}`;
  let known;
  try {
    known = (await cache.get(key)) ?? {};
    // Only the live site checks, so previews and localhost don't use up lookups.
    if (process.env.VERCEL_ENV !== "production" || !process.env.RAPIDAPI_KEY) return known.daily ?? null;
    if (now - known.tried < WAIT) return known.daily ?? null;
    const lookups = await cache.get("lookups");
    if (lookups && lookups.left <= SPARE && !(lookups.resets < now)) return known.daily ?? null;

    if (!known.base) {
      const kept = await keptAlbum(id);
      const total = totalOf(kept?.data);
      if (total) known.base = { total, at: kept.at };
    }
    // Noted before asking, and only asked if the note holds, so a failure can't ask over and over.
    known = { ...known, tried: now };
    await cache.set(key, known, { ttl: KEEP });
    if ((await cache.get(key))?.tried !== now) return known.daily ?? null;

    const data = await askSpotify(...albumParams(id));
    const total = totalOf(data);
    if (!total) throw new Error("no stream counts");
    known = { ...known, ...compare(known, total, now) };
    await Promise.all([cache.set(key, known, { ttl: KEEP }), keepAlbum(id, data)]);
  } catch (error) {
    console.error(`own daily: ${error.message}`);
  }
  return known?.daily ?? null;
}
