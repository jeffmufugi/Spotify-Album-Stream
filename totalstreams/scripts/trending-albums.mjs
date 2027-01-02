// Finds the most streamed new albums in the world: the ones on Apple Music's album charts in many countries that came
// out in the past year, ranked by how many Spotify streams they get a day. Uses no RapidAPI requests, except for
// albums too new for Kworb to list (see `count`).
import { findByKey, findByName } from "../api/_artists.js";
import { readList } from "../api/_daily.js";
import { readChart } from "../src/dailyChart.js";
import { steady, steadyFetch } from "./steady.js";

// English ones first, since the first country with an album names it.
const COUNTRIES = "us gb ca au ie ng za in ph de fr es it nl se pl tr br mx ar co cl id jp kr".split(" ");
const DAY = 24 * 60 * 60 * 1000;
const MAX_AGE = 365 * DAY; // Also leaves out the sleep sounds and older albums that are always on the charts
const LISTED_WITHIN = 21 * DAY; // Kworb lists a new album within about two weeks
const FRESH = 8 * DAY;
const UNLISTED = 2;
const LEAST_COUNTRIES = 4;
const AT_ONCE = 5;

export const simplify = (text) =>
  text
    .normalize("NFKD")
    .replace(/\(.*?\)|\[.*?\]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

const ask = async (url) => {
  const response = await steadyFetch(url, { headers: { "User-Agent": "music-stats-site/1.0" } });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
};
const orNothing = (run) => run.catch((error) => console.warn(error.message));

// Runs a few at a time, keeping the results in order.
const each = async (list, run) => {
  const results = [];
  const waiting = [...list.entries()];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (waiting.length > 0) {
        const [index, item] = waiting.shift();
        results[index] = await run(item);
      }
    })
  );
  return results;
};

// Every recent album on the charts, with how many countries it's in.
const fetchCandidates = async () => {
  const charts = await each(COUNTRIES, (country) =>
    orNothing(ask(`https://rss.marketingtools.apple.com/api/v2/${country}/music/most-played/50/albums.json`).then((res) => res.json()))
  );
  if (charts.filter(Boolean).length < COUNTRIES.length / 2) throw new Error("Most album charts didn't answer");
  const albums = new Map();
  for (const entry of charts.flatMap((chart, index) => chart?.feed.results.map((entry) => ({ ...entry, country: COUNTRIES[index] })) ?? [])) {
    if (!entry.artistId || Date.now() - Date.parse(entry.releaseDate) > MAX_AGE) continue;
    const album = albums.get(entry.id) ?? { ...entry, countries: 0 };
    album.countries += 1;
    albums.set(entry.id, album);
  }
  return [...albums.values()];
};

// The Spotify ID of each album's artist: from Wikidata, or by name from Spotify's daily charts, or by name from Wikidata.
const findArtists = async (albums) => {
  const known = await steady(() => findByKey("P2850", [...new Set(albums.map(({ artistId }) => artistId))]));
  const charted = new Map();
  await each(["global", "us"], async (page) => {
    const html = await orNothing(ask(`https://kworb.net/spotify/country/${page}_daily.html`).then((res) => res.text()));
    for (const { artists } of html ? readChart(html, 200).songs : []) for (const { id, name } of artists) charted.set(simplify(name), id);
  });
  const idOf = ({ artistId, artistName }) => known[artistId]?.id ?? charted.get(simplify(artistName));
  const named = (await orNothing(steady(() => findByName([...new Set(albums.filter((album) => !idOf(album)).map(({ artistName }) => artistName))])))) ?? {};
  return new Map(albums.map((album) => [album.id, idOf(album) ?? named[album.artistName]]));
};

// The album on its artist's list, in the edition with the most streams a day.
export const findAlbum = ({ rows, updated }, name, now = Date.now()) => {
  if (!updated || now - Date.parse(updated) > FRESH) return null;
  const same = rows.filter((row) => row.daily > 0 && simplify(row.name) === simplify(name));
  return same.sort((a, b) => b.daily - a.daily)[0] ?? null;
};

// Its name and cover at Spotify, which needs no key
export const fetchLook = async (albumId) => {
  const { title, thumbnail_url: image } = await (await ask(`https://open.spotify.com/oembed?url=https://open.spotify.com/album/${albumId}`)).json();
  return { name: title, image: `https://i.scdn.co/image/${image.split("/").pop()}` };
};

// Apple lists some albums twice, and the one on the charts can come without its songs. Then it's the other one, if there is one.
const findOnApple = async ({ id, country, name, artistName }) => {
  const itunes = async (path, params) => (await (await ask(`https://itunes.apple.com/${path}?${new URLSearchParams(params)}`)).json()).results;
  const songs = await itunes("lookup", { id, entity: "song", limit: "1", country });
  if (songs.some(({ wrapperType }) => wrapperType === "track")) return { appleId: id, country };
  const others = await itunes("search", { term: `${artistName} ${name}`, entity: "album", limit: "10", country: "us" });
  const other = others.find((album) => simplify(album.collectionName) === simplify(name) && simplify(album.artistName) === simplify(artistName));
  return other ? { appleId: String(other.collectionId), country: "us" } : { appleId: id, country };
};

// `count` finds an album Kworb doesn't list yet, with its streams so far, as { albumId, streams }.
export const fetchTrendingAlbums = async (size, count) => {
  const candidates = await fetchCandidates();
  const artists = await findArtists(candidates);
  const ids = [...new Set(artists.values())].filter(Boolean);
  const lists = new Map(
    (await each(ids, async (id) => {
      const html = await steadyFetch(`https://kworb.net/spotify/artist/${id}_albums.html`, { headers: { "User-Agent": "music-stats-site/1.0" } })
        .then((res) => (res.ok ? res.text() : null)) // Smaller artists have no list
        .catch(() => null);
      return [id, html && readList(html)];
    })).filter(([, list]) => list)
  );
  if (lists.size < ids.length / 2) throw new Error("Most artists' streams didn't answer");

  const ranked = [];
  const unlisted = [];
  for (const entry of candidates) {
    const artistId = artists.get(entry.id);
    const row = lists.has(artistId) && findAlbum(lists.get(artistId), entry.name);
    if (row) ranked.push({ entry, artistId, albumId: row.id, daily: row.daily });
    else unlisted.push({ entry, artistId });
  }

  // For new ones, their average day since they came out
  const age = ({ releaseDate }) => Date.now() - Date.parse(releaseDate);
  const newest = unlisted
    .filter(({ entry }) => entry.countries >= LEAST_COUNTRIES && age(entry) > 2 * DAY && age(entry) < LISTED_WITHIN)
    .sort((a, b) => b.entry.countries - a.entry.countries)
    .slice(0, UNLISTED);
  for (const { entry, artistId } of newest) {
    const found = await orNothing(count(entry));
    if (found) ranked.push({ entry, artistId, albumId: found.albumId, daily: Math.round(found.streams / (age(entry) / DAY)) });
  }

  // An album can have more than one ID at Apple. The one in the most countries is kept.
  const top = [...new Map(ranked.sort((a, b) => a.daily - b.daily || a.entry.countries - b.entry.countries).map((album) => [album.albumId, album])).values()].reverse().slice(0, size);
  const albums = await each(top, async ({ entry, artistId, albumId, daily }) => {
    const look = await orNothing(fetchLook(albumId));
    if (!look) return null; // Better one album short than no update
    return {
      ...((await orNothing(findOnApple(entry))) ?? { appleId: entry.id, country: entry.country }),
      albumId,
      ...look,
      artist: entry.artistName,
      artistId,
      date: Date.parse(entry.releaseDate),
      year: Number(entry.releaseDate.slice(0, 4)),
      daily,
    };
  });
  return albums.filter(Boolean);
};
