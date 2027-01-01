// What the year did on Billboard's US charts, for "The year in numbers": the lists are from Wikipedia, the songs and covers
// from Kworb, Spotify and Apple Music. Uses no RapidAPI requests.
import { readList } from "../api/_daily.js";
import { findAlbum as findOnApple, getResults } from "../src/appleMusic.js";
import { countWeeks, isDebut, newAlbums, readTopTens, readWeeks, topFive } from "./chartYear.js";
import { addAppleSongs } from "./apple-songs.mjs";
import { albumsPage, ask, getArtists, getPages, saveNumberOnes } from "./number-ones.mjs";
import { findAlbum } from "./trending-albums.mjs";
import { findSong, plainName } from "./years.js";

const FEWEST_WEEKS = 8; // Until a new year has this many, it's the one before
const SPARE = 3; // For the debuts that turn out to be older

const orNothing = (run) => run.catch((error) => console.warn(error.message));
const fetchImage = async (kind, id) => {
  const { thumbnail_url: image } = await (await ask(`https://open.spotify.com/oembed?url=https://open.spotify.com/${kind}/${id}`)).json();
  return `https://i.scdn.co/image/${image.split("/").pop().replace("ab67616100005174", "ab6761610000e5eb")}`; // An artist's in 640px
};

// `before` is what was saved last time, so only what's new is looked up.
export const fetchChartYear = async (before, today = new Date()) => {
  const now = today.getUTCFullYear();
  const pages = await getPages([now, now - 1, now - 2].map(albumsPage));
  const weeks = Object.fromEntries(pages.map((page, index) => [now - index, readWeeks(page, now - index)]));
  const year = weeks[now].length < FEWEST_WEEKS ? now - 1 : now;
  const [albums, earlier] = [weeks[year], weeks[year - 1]];
  const [ones, tops] = await getPages([`List of Billboard Hot 100 number ones of ${year}`, `List of Billboard Hot 100 top-ten singles in ${year}`]);
  const songs = readWeeks(ones, year);
  const topTens = readTopTens(tops);
  if (albums.length < FEWEST_WEEKS || songs.length < FEWEST_WEEKS || earlier.length < 50) throw new Error(`Wikipedia has ${albums.length} and ${songs.length} weeks for ${year}`);
  const idOf = await getArtists();
  await saveNumberOnes(weeks, idOf);

  const lists = new Map();
  const listOf = (kind, artistId) => {
    const path = `${artistId}_${kind}`;
    if (!lists.has(path)) lists.set(path, ask(`https://kworb.net/spotify/artist/${path}.html`).then((response) => response.text()).then(readList));
    return lists.get(path);
  };
  const toSong = (row, { artist, artistId }) => ({ id: row.id, name: row.name.replace(/^\*\s*/, "").replace(/\s*[([](?:feat|ft|with)\b.*$/i, ""), artist, artistId, streams: row.total });
  const known = new Map(Object.values(before?.facts ?? {}).flat().filter(({ image, song }) => image && song).map((item) => [`${item.name ?? ""}/${item.artist}`, item]));

  // The album at Spotify, with the day it came out and its most played song
  const lookUpAlbum = async ({ name, artist }, artistId) => {
    const [albumList, songList] = await Promise.all([listOf("albums", artistId), listOf("songs", artistId)]);
    const row = findAlbum(albumList, name) ?? albumList.rows.find((one) => plainName(one.name).startsWith(plainName(name)));
    if (!row) return {};
    const image = await fetchImage("album", row.id);
    const apple = await orNothing(findOnApple(name, artist));
    const tracks = apple ? ((await orNothing(getResults("lookup", { id: apple.collectionId, entity: "song", limit: "200" }))) ?? []) : [];
    const top = tracks.flatMap(({ trackName }) => (trackName ? (findSong(songList.rows, trackName) ?? []) : [])).sort((a, b) => b.total - a.total)[0];
    return { albumId: row.id, image, released: apple?.releaseDate?.slice(0, 10), ...(top && { song: { ...toSong(top, { artist, artistId }), albumId: row.id, image } }) };
  };
  const lookUpSong = async ({ name, artist }, artistId) => {
    const row = findSong((await listOf("songs", artistId)).rows, name);
    if (!row) return {};
    const image = await fetchImage("track", row.id);
    return { image, song: { ...toSong(row, { artist, artistId }), name, image } };
  };
  // An artist, with the most played of their songs from the top ten
  const lookUpArtist = async ({ artist, songs: names }, artistId) => {
    const { rows } = await listOf("songs", artistId);
    const top = names.flatMap((name) => findSong(rows, name) ?? []).sort((a, b) => b.total - a.total)[0];
    return { image: await fetchImage("artist", artistId), ...(top && { song: { ...toSong(top, { artist, artistId }), image: await fetchImage("track", top.id) } }) };
  };
  // One at a time, as Apple only answers so many
  const all = async (list, lookUp) => {
    const found = [];
    for (const { songs: names, ...item } of list) {
      const last = known.get(`${item.name ?? ""}/${item.artist}`);
      const artistId = idOf(item.artist);
      const extra = last ? { albumId: last.albumId, released: last.released, image: last.image, song: last.song } : artistId ? await orNothing(lookUp({ ...item, songs: names }, artistId)) : {};
      found.push({ ...item, artistId, ...extra });
    }
    return found;
  };
  // All five need a picture, or it's no game
  const whole = (list) => (list.every(({ image, artistId }) => image && artistId) ? list : []);

  const debuts = await all(newAlbums(albums, earlier).slice(0, 5 + SPARE), lookUpAlbum);
  const facts = {
    debuts: topFive(debuts.filter(isDebut), "units"),
    topTens: await all(topFive(topTens, "count"), lookUpArtist),
    songWeeks: await all(topFive(countWeeks(songs), "weeks"), lookUpSong),
    albumWeeks: await all(topFive(countWeeks(albums), "weeks"), lookUpAlbum),
  };
  const heard = Object.values(facts).flat().flatMap(({ song }) => song ?? []);
  const withApple = new Map((await addAppleSongs([...new Map(heard.filter(({ apple }) => !apple).map((song) => [song.id, song])).values()])).map((song) => [song.id, song]));
  return {
    year,
    through: [...albums, ...songs].map(({ date }) => date).sort().at(-1),
    facts: Object.fromEntries(Object.entries(facts).map(([name, list]) => [name, whole(list).map((item) => (item.song ? { ...item, song: withApple.get(item.song.id) ?? item.song } : item))])),
  };
};
