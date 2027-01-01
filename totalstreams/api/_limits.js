import { createHash } from "node:crypto";
import { getCache } from "@vercel/functions";
import { knownLookups } from "./_spotify.js";

// Keeps a script from using up the month's Spotify lookups. Only new lookups count, not saved answers.
const HOUR = 60 * 60; // Seconds
const PER_VISITOR = 40; // An hour
const FREE_PER_VISITOR = 120; // An hour. Answers from the free lists, which would turn the site away if it asked too much
const SHARE = 10; // A day can use a tenth of the month's lookups
const FEWEST = 20; // A day, however small the plan is
const UNKNOWN = 50; // A day, until RapidAPI has said how big the plan is
export const SPARE = 15; // Lookups left alone, for the weekly chart

// Vercel's store can't add one by itself, so visits at the same moment could miss each other. This server's own
// count covers those. Servers elsewhere don't share it, so the limits are close, not exact.
const here = new Map();
const readCount = async (key) => Math.max(here.get(key) ?? 0, (await getCache().get(key).catch(() => null)) ?? 0);
const addOne = async (key, count, ttl) => {
  const next = Math.max(count, here.get(key) ?? 0) + 1;
  if (here.size > 5000) here.clear();
  here.set(key, next);
  await getCache().set(key, next, { ttl }).catch(() => {});
};

// Vercel sets this address itself, so visitors can't make one up. Only a scrambled copy is kept, for an hour or so.
const visitorKey = (headers, hour) => {
  const address = headers?.["x-real-ip"];
  return address ? `visitor-${hour}-${createHash("sha256").update(`${process.env.RAPIDAPI_KEY} ${hour} ${address}`).digest("hex").slice(0, 32)}` : null;
};

// Whether this visitor can use one more lookup, and counts it if so.
export const takeLookup = async (headers, now = Date.now()) => {
  const visitor = visitorKey(headers, Math.floor(now / (HOUR * 1000)));
  const day = `lookups-${new Date(now).toISOString().slice(0, 10)}`;
  const [mine, today, lookups] = await Promise.all([visitor ? readCount(visitor) : 0, readCount(day), knownLookups()]);
  if (mine >= PER_VISITOR) return false;
  if (today >= (lookups?.limit ? Math.max(FEWEST, Math.ceil(lookups.limit / SHARE)) : UNKNOWN)) return false;
  if (lookups && lookups.left <= SPARE && !(lookups.resets < now)) return false;
  await Promise.all([visitor && addOne(visitor, mine, HOUR), addOne(day, today, 25 * HOUR)]);
  return true;
};

// The same for an answer from the free lists, for when there's no lookup to use.
export const takeFree = async (headers, now = Date.now()) => {
  const visitor = visitorKey(headers, Math.floor(now / (HOUR * 1000)));
  if (!visitor) return true;
  const key = `free-${visitor}`;
  const mine = await readCount(key);
  if (mine >= FREE_PER_VISITOR) return false;
  await addOne(key, mine, HOUR);
  return true;
};
