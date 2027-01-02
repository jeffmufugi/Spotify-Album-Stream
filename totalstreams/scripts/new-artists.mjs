// Saves public/newtoyou.json, for "New to you" on Discover: smaller artists that fans of a big one also play (from
// src/similar.json), each with a recent song to hear. `npm run new` looks at a few, the ones seen longest ago first, and
// `npm run new -- 100` at that many. Uses no RapidAPI requests.
//   guides: the big artists, the most listened to first: [{ id, name, image, listeners, like: [artist ID, …], past, near }], the closest first.
//     `past` is { [artist ID]: a star who's further down the same "Fans also like" list }, and `near` everyone
//     on that list or whose own list they're on
//   artists: { [id]: { name, image, listeners, song } }. `listeners` is null for those too small for Kworb's list, which are under `least`
import { readFile, writeFile } from "node:fs/promises";
import { readList } from "../api/_daily.js";
import { getResults, songKey } from "../src/appleMusic.js";
import { steadyFetch } from "./steady.js";
import { simplify } from "./trending-albums.mjs";

const OUT = new URL("../public/newtoyou.json", import.meta.url);
const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const YEAR = 365 * 24 * 60 * 60 * 1000;
const MOST_LISTENERS = 15_000_000;
const BIG = 10_000_000; // An artist to start from, who's always bigger than the ones to meet
const RECENT = 3 * YEAR; // A song to hear
const NEWCOMER = 7 * YEAR; // Their biggest song is from then or later, so a famous old band isn't "new"
// Nobody who likes their bandmates still has to meet them
const BANDMATES = new Set(["JISOO", "LISA", "ROSÉ", "JENNIE", "RM", "Jin", "SUGA", "Agust D", "j-hope", "Jimin", "V", "Jung Kook"]);
const SCORES = /soundtrack|classical|score|instrumental|holiday|children/i;
const A_DAY = 15; // Artists looked at again in each update
const PAUSE = 3300; // Apple only answers about 20 questions a minute
const STAR = 20_000_000;
const STARS = 3; // So it isn't the same one each time
const FEWEST = 1; // For a big artist to be one to start from

const getText = async (url) => {
  const response = await steadyFetch(url, { headers: { "User-Agent": "music-stats-site/1.0" } });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
};

// { [artist ID]: monthly listeners } for the 2,500 most listened to
export const readListeners = (html) =>
  Object.fromEntries([...html.matchAll(/artist\/(\w{22})_songs\.html">[^<]+<\/a><\/div><\/td><td>([\d,]+)/g)].map(([, id, count]) => [id, Number(count.replaceAll(",", ""))]));

// Their most played song of the past few years, or null for anyone who isn't new or whose songs can't be told apart. `rows` are
// Kworb's, and `tracks` Apple's.
export const pickSong = (rows, tracks, now = Date.now()) => {
  const songs = rows.flatMap((row) => {
    const same = tracks.filter(({ trackName, previewUrl }) => previewUrl && songKey(trackName) === songKey(row.name));
    if (same.length === 0) return [];
    const track = same.reduce((first, one) => (one.releaseDate < first.releaseDate ? one : first)); // When it first came out
    return [{ ...row, track, age: now - Date.parse(track.releaseDate) }];
  }).sort((a, b) => b.total - a.total);
  if (songs.length === 0 || songs[0].age > NEWCOMER || SCORES.test(songs[0].track.primaryGenreName)) return null;
  return songs.filter(({ age, daily }) => age < RECENT && daily > 0).sort((a, b) => b.daily - a.daily)[0] ?? null;
};

// The most listened to stars that are further from a big artist than `id` is, on the list of who their fans also like
export const starsPast = (id, list, listeners) =>
  list.slice(list.indexOf(id) + 1).filter((other) => listeners[other] >= STAR && listeners[other] > 2 * (listeners[id] ?? 0)).sort((a, b) => listeners[b] - listeners[a]).slice(0, STARS);

// Everyone on an artist's list, or whose own list they're on
export const nearOf = (id, similar) => [...new Set([...similar[id], ...Object.keys(similar).filter((other) => similar[other].includes(id))])];

// Someone's name and photo, for a big artist who's on nobody else's list
const findArtist = async (id) => {
  const { title, thumbnail_url: image } = JSON.parse(await getText(`https://open.spotify.com/oembed?url=https://open.spotify.com/artist/${id}`));
  return { name: title, image: image.replace(/ab6761610000[0-9a-f]{4}/, "ab6761610000e5eb") };
};

const findSong = async (id, name) => {
  const { rows } = readList(await getText(`https://kworb.net/spotify/artist/${id}_songs.html`));
  const results = await getResults("search", { term: name, entity: "song", attribute: "artistTerm", limit: "200" });
  const song = pickSong(rows, results.filter(({ artistName }) => simplify(artistName).startsWith(simplify(name))));
  if (!song) return null;
  const { track } = song;
  return {
    id: song.id, name: song.name.replace(/^\*\s*/, ""), artist: name, artistId: id, album: track.collectionName, streams: song.total, date: track.releaseDate.slice(0, 10),
    image: track.artworkUrl100.replace("100x100bb", "300x300bb"), apple: { url: track.trackViewUrl, preview: track.previewUrl },
  };
};

const run = async (count) => {
  const [{ artists: known, similar }, charts] = await Promise.all([read("../src/similar.json"), read("../src/charts.json")]);
  const before = await read("../public/newtoyou.json").catch(() => ({ artists: {}, looked: {} }));
  const listeners = readListeners(await getText("https://kworb.net/spotify/listeners.html"));
  const counts = Object.values(listeners);
  if (counts.length < 2000) throw new Error("Kworb's list of listeners is too short");
  const least = Math.min(...counts);
  const names = Object.fromEntries([...charts.tours, ...charts.dcShows].map(({ artistId, artist, image }) => [artistId, { name: artist, image }]));
  for (const [id, [name, photo]] of Object.entries(known)) names[id] = { name, image: `https://i.scdn.co/image/${photo}` };

  for (const [id] of Object.entries(similar).filter(([id]) => !names[id] && listeners[id] >= BIG)) {
    names[id] = before.guides?.find((guide) => guide.id === id) ?? (await findArtist(id).catch(() => undefined));
  }

  const small = [...new Set(Object.values(similar).flat())].filter((id) => names[id] && !BANDMATES.has(names[id].name) && (listeners[id] ?? 0) < MOST_LISTENERS);
  const looked = Object.fromEntries(small.map((id) => [id, before.looked[id] ?? 0]));
  const artists = Object.fromEntries(small.filter((id) => before.artists[id]).map((id) => [id, before.artists[id]]));
  const next = [...small].sort((a, b) => looked[a] - looked[b]).slice(0, count);
  const save = async () => {
    for (const id of Object.keys(artists)) artists[id] = { ...names[id], listeners: listeners[id] ?? null, song: artists[id].song };
    const guides = Object.entries(similar)
      .filter(([id]) => names[id]?.image && listeners[id] >= BIG)
      .map(([id, list]) => ({ id, name: names[id].name, image: names[id].image, listeners: listeners[id], like: list.filter((other) => artists[other] && (listeners[other] ?? 0) < listeners[id]) }))
      .filter(({ like }) => like.length >= FEWEST)
      .map((guide) => ({ ...guide, near: nearOf(guide.id, similar), past: Object.fromEntries(guide.like.map((other, index) => {
          const stars = starsPast(other, similar[guide.id], listeners).filter((star) => names[star]);
          return [other, names[stars[index % stars.length]]?.name];
        })) }))
      .sort((a, b) => b.listeners - a.listeners);
    await writeFile(OUT, `${JSON.stringify({ least, guides, artists, looked })}\n`);
    return guides.length;
  };
  for (const [index, id] of next.entries()) {
    const started = Date.now();
    try {
      const song = await findSong(id, names[id].name);
      if (song) artists[id] = { song };
      else delete artists[id];
    } catch (error) {
      console.warn(`${names[id].name}: ${error.message}`); // Keeps what it had
    }
    looked[id] = Date.now();
    if (index % 20 === 19) await save();
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, PAUSE - (Date.now() - started))));
  }
  console.log(`${Object.keys(artists).length} new artists of ${small.length}, from ${await save()} big ones`);
};

if (process.argv[1]?.endsWith("new-artists.mjs")) await run(Number(process.argv[2]) || A_DAY);
