// Finds the albums behind src/albumSales.js on Spotify, for the charts on Discover. Uses no RapidAPI requests.
import { readFile } from "node:fs/promises";
import { readList } from "../api/_daily.js";
import { salesOf } from "../src/albumSales.js";
import { steadyFetch } from "./steady.js";
import { fetchLook, findAlbum } from "./trending-albums.mjs";

const SIZE = 20;
const SPARE = 6; // Some can't be found
const OTHER = /[([][^)\]]*\b(acoustic|live|instrumental|commentary|karaoke)\b/i; // Not what sold that week
const sameWeek = (a) => (b) => a.artistId === b.artistId && a.date === b.date;

// What's known from last time is kept, so only new albums are looked up.
export const fetchAlbumSales = async (before = []) => {
  const years = JSON.parse(await readFile(new URL("../public/numberones.json", import.meta.url), "utf8"));
  const found = [];
  for (const sold of salesOf(years, SIZE + SPARE)) {
    if (found.length === SIZE) break;
    const { artistId, name, date, units, weeks } = sold;
    const last = before.find(sameWeek(sold));
    if (last) {
      found.push({ ...last, units, weeks });
      continue;
    }
    try {
      const response = await steadyFetch(`https://kworb.net/spotify/artist/${artistId}_albums.html`, { headers: { "User-Agent": "music-stats-site/1.0" } });
      if (!response.ok) throw new Error(`Kworb answered ${response.status}`);
      const html = await response.text();
      const artist = html.match(/<title>(.*?) - Spotify/i)?.[1];
      const { rows, updated } = readList(html);
      const album = findAlbum({ rows: rows.filter((row) => OTHER.test(name) || !OTHER.test(row.name)), updated }, name);
      if (!artist || !album) throw new Error("not on its artist's list");
      found.push({ albumId: album.id, ...(await fetchLook(album.id)), artist, artistId, date, units, weeks });
    } catch (error) {
      console.warn(`Album sales, ${name}: ${error.message}`);
    }
  }
  if (found.length < SIZE / 2) throw new Error(`Only ${found.length} albums found`);
  return found;
};
