import { getCache } from "@vercel/functions";
import { EVENT_CITIES } from "../src/events.js";

// Concerts near a city in the next weeks, from Ticketmaster's Discovery API. Part of [route].js, as /api/events.
// It needs a free key from https://developer.ticketmaster.com, as TICKETMASTER_API_KEY, which allows 5,000 requests a day.
// Their terms only allow keeping events for a short while.
const HOUR = 60 * 60; // Seconds
const FRESH = 3 * HOUR;
const KEEP = 24 * HOUR; // For when Ticketmaster can't be reached
const DAYS = 45;
const MILES = 30;
const NOT_SHOWS = /\b(parking|vip (upgrade|package|lounge)|upgrade only|season ticket|suite (rental|deposit)|gift card|add-?on)\b/i;
const OFF = ["canceled", "cancelled", "postponed"];

// Ticketmaster takes places as geohashes: halves the map again and again, five steps to a letter.
const LETTERS = "0123456789bcdefghjkmnpqrstuvwxyz";
export const geohash = ({ lat, lon }, length = 7) => {
  const ranges = [[-180, 180], [-90, 90]];
  let hash = "";
  for (let letter = 0, step = 0; letter < length; letter += 1) {
    let index = 0;
    for (let bit = 0; bit < 5; bit += 1, step += 1) {
      const range = ranges[step % 2];
      const middle = (range[0] + range[1]) / 2;
      const isUpper = (step % 2 ? lat : lon) >= middle;
      range[isUpper ? 0 : 1] = middle;
      index = index * 2 + Number(isUpper);
    }
    hash += LETTERS[index];
  }
  return hash;
};

export const readEvents = (answer) => {
  const seen = new Set();
  return (answer._embedded?.events ?? []).flatMap(({ id, name, url, dates, priceRanges, test, _embedded }) => {
    const venue = _embedded?.venues?.[0];
    const { localDate, localTime, dateTBA, dateTBD } = dates?.start ?? {};
    if (test || !id || !name || !/^https?:\/\//.test(url) || !venue?.name || !localDate || dateTBA || dateTBD) return [];
    if (OFF.includes(dates.status?.code) || NOT_SHOWS.test(name)) return [];
    const at = `${localDate}T${typeof localTime === "string" ? localTime.slice(0, 5) : "00:00"}`;
    const key = `${at} ${venue.name} ${name}`.toLowerCase();
    if (seen.has(key)) return [];
    seen.add(key);
    // Often missing. A lowest price of 0 usually means it isn't known, so it never counts as free.
    const cheapest = (priceRanges ?? []).filter(({ min }) => min > 0).sort((a, b) => a.min - b.min)[0];
    return [{
      id, title: name, url: url.replace(/^http:/, "https:"), at, venue: venue.name, city: venue.city?.name ?? "", kind: "show",
      ...(cheapest && { price: cheapest.min, currency: cheapest.currency }),
    }];
  });
};

const ask = async (city) => {
  const now = Date.now();
  const time = (ms) => `${new Date(ms).toISOString().slice(0, 19)}Z`;
  const params = new URLSearchParams({
    apikey: process.env.TICKETMASTER_API_KEY, geoPoint: geohash(city), radius: MILES, unit: "miles", classificationName: "music",
    startDateTime: time(now), endDateTime: time(now + DAYS * 24 * HOUR * 1000), sort: "date,asc", size: 200, locale: "*",
  });
  const response = await fetch(`https://app.ticketmaster.com/discovery/v2/events.json?${params}`, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Ticketmaster answered ${response.status}`); // Never the address, which has the key
  return readEvents(await response.json());
};

export default async function events({ near, ...others }, res) {
  const city = EVENT_CITIES.find(({ name }) => name === near);
  if (!city || Object.keys(others).length > 0) return res.status(400).json({ error: "A known city is required" });
  const answer = (list, seconds) => {
    res.setHeader("Cache-Control", `public, max-age=${Math.min(1800, seconds)}, s-maxage=${seconds}`);
    return res.status(200).json({ events: list });
  };
  if (!process.env.TICKETMASTER_API_KEY) return answer([], 300); // The picks still show

  const key = `events-${city.name}`;
  const kept = await getCache().get(key).catch(() => null);
  const age = kept ? Math.floor((Date.now() - kept.at) / 1000) : Infinity;
  if (age < FRESH) return answer(kept.events, Math.max(60, FRESH - age));
  try {
    const list = await ask(city);
    await getCache().set(key, { at: Date.now(), events: list }, { ttl: KEEP }).catch(() => {});
    return answer(list, FRESH);
  } catch (error) {
    console.error(`events: ${error.message}`);
    if (age < KEEP) return answer(kept.events, 300);
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
    return res.status(502).json({ error: "Failed to fetch events" });
  }
}
