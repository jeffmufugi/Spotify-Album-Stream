// Finds the albums behind src/albumSales.js on Spotify, for the charts on Discover. Uses no RapidAPI requests.
import { readFile } from "node:fs/promises";
import { readList } from "../api/_daily.js";
import { matchSongs } from "../api/_freeAlbum.js";
import { salesOf } from "../src/albumSales.js";
import { getResults } from "../src/appleMusic.js";
import { steadyFetch } from "./steady.js";
import { fetchLook, findAlbum, simplify } from "./trending-albums.mjs";

const SIZE = 20;
const SPARE = 6; // Some can't be found
const OTHER = /[([][^)\]]*\b(acoustic|live|instrumental|commentary|karaoke)\b/i; // Not what sold that week
const sameWeek = (a) => (b) => a.artistId === b.artistId && a.date === b.date;

const askKworb = async (page) => {
  const response = await steadyFetch(`https://kworb.net/spotify/artist/${page}.html`, { headers: { "User-Agent": "music-stats-site/1.0" } });
  if (!response.ok) throw new Error(`Kworb answered ${response.status}`);
  return response;
};

// The same album at Apple: from a search, or from its artist's own list, as a search leaves out some of the latest ones.
const nameOf = (name) => simplify(name.replace(/ - (EP|Single)$/, ""));
const findAtApple = async ({ name, artist }) => {
  const isIt = ({ collectionName = "" }) => nameOf(collectionName) === nameOf(name);
  const results = (await getResults("search", { term: `${artist} ${name}`, entity: "album", limit: "25" })).filter(({ artistName }) => simplify(artistName) === simplify(artist));
  const found = results.find(isIt);
  if (found || results.length === 0) return found;
  return (await getResults("lookup", { id: results[0].artistId, entity: "album", limit: "200", sort: "recent" })).find(isIt);
};

// The album with its most played song, to listen to. Apple only answers so many questions a minute, so these go one by one.
const PAUSE = 3500;
const addSong = async (album) => {
  if (album.song?.apple?.preview) return album;
  await new Promise((resolve) => setTimeout(resolve, PAUSE));
  const { albumId, name, artist, artistId, image } = album;
  try {
    const match = await findAtApple(album);
    if (!match) throw new Error("not at Apple");
    const tracks = (await getResults("lookup", { id: match.collectionId, entity: "song", limit: "200" })).filter(({ previewUrl, trackName }) => previewUrl && trackName);
    const { rows } = readList(await (await askKworb(`${artistId}_songs`)).text());
    const songs = matchSongs(tracks.map(({ trackName, trackViewUrl, previewUrl }) => ({ name: trackName, apple: { url: trackViewUrl, preview: previewUrl } })), rows);
    if (songs.length === 0) throw new Error("none of its songs are counted");
    const top = songs.reduce((most, one) => (one.streams > most.streams ? one : most));
    return { ...album, song: { id: top.id, albumId, name: top.name, artist, artistId, image, streams: top.streams, apple: top.apple } };
  } catch (error) {
    console.warn(`A song from ${name}: ${error.message}`);
    return album;
  }
};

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
      const response = await askKworb(`${artistId}_albums`);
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
  const albums = [];
  for (const album of found) albums.push(await addSong(album));
  return albums;
};
