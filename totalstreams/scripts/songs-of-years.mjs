// The songs behind "What was playing when you were 17?": public/years.json, which the iPhone app reads too.
// `npm run years` brings each song's streams up to date, and the order with them. Uses no RapidAPI requests.
// `npm run years -- 2026` adds a year, once Wikipedia has Billboard's list for it. Then change LAST_YEAR in
// src/yearWords.js and Year.all in the app.
import { readFile, writeFile } from "node:fs/promises";
import { readList } from "../api/_daily.js";
import { getResults } from "../src/appleMusic.js";
import { fetchCover } from "./comebacks.mjs";
import { steadyFetch } from "./steady.js";
import { artistNames, findSong, isSeasonal, plainName, readArtists, readYear } from "./years.js";

const OUT = new URL("../public/years.json", import.meta.url);
const HITS = new URL("./hityears.json", import.meta.url);
const SIZE = 8;
const AT_ONCE = 5;
const LEAST_READ = 0.9; // Of the artists' lists, or nothing changes

const getText = async (url) => {
  const response = await steadyFetch(url, { headers: { "User-Agent": "music-stats-site/1.0" } });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
};

// Kworb's list of each artist's songs: a map of ID to { updated, rows }, without those it couldn't read.
const fetchLists = async (ids) => {
  const queue = [...new Set(ids)];
  const lists = new Map();
  const read = async () => {
    for (let id = queue.pop(); id; id = queue.pop()) {
      const list = await getText(`https://kworb.net/spotify/artist/${id}_songs.html`).then(readList).catch((error) => console.warn(error.message));
      if (list?.updated && list.rows.length) lists.set(id, list);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, read));
  return lists;
};

// The day most of the lists are from
const commonDay = (lists) => {
  const count = new Map();
  for (const { updated } of lists.values()) count.set(updated, (count.get(updated) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0][0];
};
const byDaily = (a, b) => b.daily - a.daily;

const refresh = async ({ years }) => {
  const all = Object.values(years).flatMap(({ songs }) => songs);
  const wanted = new Set(all.map(({ artistId }) => artistId));
  const lists = await fetchLists(wanted);
  if (lists.size < wanted.size * LEAST_READ) throw new Error(`Only read ${lists.size} of ${wanted.size} artists; years.json left as it was`);
  for (const song of all) {
    const row = lists.get(song.artistId)?.rows.find(({ id }) => id === song.id);
    if (row?.daily) Object.assign(song, { daily: row.daily, streams: row.total });
  }
  for (const year of Object.values(years)) year.songs.sort(byDaily);
  return { updated: commonDay(lists), years };
};

const addYear = async (saved, year) => {
  const title = `Billboard Year-End Hot 100 singles of ${year}`;
  const page = JSON.parse(await getText(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", format: "json", formatversion: "2", titles: title })}`)).query.pages[0];
  const places = page.missing ? [] : readYear(page.revisions[0].slots.main.content);
  if (places.length < 90) throw new Error(`Wikipedia has ${places.length} songs for ${year}`);
  const ids = readArtists(await getText("https://kworb.net/spotify/artists.html"));
  const named = places.map((song) => ({ ...song, artistId: artistNames(song.artist).map((name) => ids.get(name)).find(Boolean) })).filter(({ artistId }) => artistId);
  const lists = await fetchLists(named.map(({ artistId }) => artistId));
  const counted = named.flatMap(({ place, name, artist, artistId }) => {
    const row = findSong(lists.get(artistId)?.rows ?? [], name);
    return row?.daily && !isSeasonal(name) ? [{ id: row.id, name, artist: artist.replace(/\s+(featuring|feat\.?|ft\.?)\s+/i, " feat. "), artistId, place, daily: row.daily, streams: row.total }] : [];
  });
  const songs = [];
  for (const song of counted.sort(byDaily).slice(0, SIZE)) {
    const results = await getResults("search", { term: `${song.name} ${artistNames(song.artist)[0]}`, entity: "song", limit: "25" }).catch(() => []);
    const match = results.find(({ trackName, artistName, previewUrl }) => previewUrl && plainName(trackName) === plainName(song.name) && artistNames(song.artist).some((name) => plainName(artistName.replace(/^the\s+/i, "")).includes(name)));
    songs.push({ ...song, image: await fetchCover(song.id), ...(match && { album: match.collectionName, apple: { url: match.trackViewUrl, preview: match.previewUrl } }) });
  }
  saved.years[year] = { first: { name: places[0].name, artist: places[0].artist }, songs };
  const hits = JSON.parse(await readFile(HITS, "utf8"));
  for (const { artistId, name } of named) hits[`${artistId}${plainName(name)}`] ??= year;
  await writeFile(HITS, JSON.stringify(hits));
  return saved;
};

const saved = JSON.parse(await readFile(OUT, "utf8"));
const year = Number(process.argv[2]);
await writeFile(OUT, JSON.stringify(year ? await addYear(saved, year) : await refresh(saved)));
console.log(year ? `Added ${year}: ${saved.years[year].songs.map(({ name }) => name).join(", ")}` : `Updated ${Object.keys(saved.years).length} years`);
