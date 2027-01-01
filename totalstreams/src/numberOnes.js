import { keyOf } from "./albumKey.js";
import { shortCount } from "./shortCount.js";

// What an album did on the US chart, from public/numberones.json: every No. 1 album since 2000, by year (see scripts/number-ones.mjs).
const FIRST_YEAR = 2000;
const DEBUT = 24 * 24 * 60 * 60 * 1000; // A chart's date is about two weeks after the day an album came out
const many = (count) => `${count} week${count === 1 ? "" : "s"}`;

// { weeks, units } or null. Its `units` are only there when it started at No. 1, as they're those of its first week there.
export const findNumberOne = (years, album) => {
  const released = Date.parse(album.date);
  if (!album.artistId || !(new Date(released).getUTCFullYear() >= FIRST_YEAR)) return null; // An older one may have been there before
  const key = keyOf(album);
  const found = Object.values(years).flat().filter(([artistId, name]) => artistId === album.artistId && keyOf({ name, artistId }) === key);
  if (found.length === 0) return null;
  const [, , date, units] = found[0];
  return { weeks: found.reduce((sum, [, , , , weeks]) => sum + weeks, 0), units: Math.abs(Date.parse(date) - released) < DEBUT ? units : 0 };
};

// "463K in its first US week · 4 weeks at No. 1"
export const sayNumberOne = ({ weeks, units }) => (units > 0 ? `${shortCount(units)} in its first US week · ${many(weeks)} at No. 1` : `${many(weeks)} at No. 1 in the US`);
