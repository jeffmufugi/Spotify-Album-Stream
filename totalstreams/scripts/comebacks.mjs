// Songs that were hits years ago and have only just reached Spotify's daily charts, from Kworb's pages. Uses no RapidAPI requests.
import { readFile } from "node:fs/promises";
import { readChart } from "../src/dailyChart.js";
import { steadyFetch } from "./steady.js";
import { isSeasonal, plainName } from "./years.js";

// The year each song was one of the hundred biggest in the US, by artist and name (see songs-of-years.mjs)
const hitYears = JSON.parse(await readFile(new URL("./hityears.json", import.meta.url)));
const PLACES = [["us", "in the US"], ["global", "worldwide"], ["gb", "in the UK"]];
const MOST_DAYS = 90;
const LEAST_AGE = 10; // Years
const SIZE = 9;

// A new upload of an old song starts from zero, so it only looks new: "Linger - Remastered 2026".
const isReupload = (name, year) => [...name.matchAll(/\b(20\d\d)\b/g)].some(([, made]) => year - Number(made) <= 3);

// `charts` is [{ where, date, songs }]. Each song once, where it's the newest, with the newest first.
export const pickComebacks = (charts, years = hitYears) => {
  const found = new Map();
  for (const { where, date, songs } of charts) {
    const now = Number(date.slice(0, 4));
    for (const { id, name, artist, artistId, day, days } of songs) {
      const key = `${artistId}${plainName(name)}`;
      const year = years[key];
      if (!year || !days || now - year < LEAST_AGE || days > MOST_DAYS || isSeasonal(name) || isReupload(name, now)) continue;
      if (!(found.get(key)?.days <= days)) found.set(key, { id, name: name.replace(/\s+-\s+.*$|\s*\((w\/|with|feat).*$/i, ""), artist, artistId, year, where, days, day, date });
    }
  }
  return [...found.values()].sort((a, b) => a.days - b.days).slice(0, SIZE);
};

export const fetchCover = async (id) => {
  const response = await steadyFetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${id}`);
  if (!response.ok) throw new Error(`${id}'s cover answered ${response.status}`);
  return (await response.json()).thumbnail_url?.replace(/^https:\/\/[^/]+/, "https://i.scdn.co");
};

export const fetchComebacks = async (before = []) => {
  const charts = await Promise.all(
    PLACES.map(async ([page, where]) => {
      const response = await steadyFetch(`https://kworb.net/spotify/country/${page}_daily.html`, { headers: { "User-Agent": "music-stats-site/1.0" } });
      if (!response.ok) throw new Error(`Kworb answered ${response.status}`);
      const { date, songs } = readChart(await response.text());
      if (!date || songs.length < 100) throw new Error(`Kworb's ${page} chart has ${songs.length} songs`);
      return { where, date, songs };
    })
  );
  const known = new Map(before.map((song) => [song.id, song]));
  const songs = await Promise.all(
    pickComebacks(charts).map(async (song) => {
      const image = known.get(song.id)?.image ?? (await fetchCover(song.id).catch((error) => console.warn(error.message)));
      return image ? { ...song, image } : null;
    })
  );
  return songs.filter(Boolean);
};
