// Finds the most streamed new albums in the world: the ones on Apple Music's album charts in many countries that came
// out in the past year, ranked by how many Spotify streams they get a day. Uses no RapidAPI requests, except for
// albums too new for Kworb to list (see `count`).
import { findByKey, findByName } from "../api/_artists.js";
import { decode, readList } from "../api/_daily.js";
import { matchSongs } from "../api/_freeAlbum.js";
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
const LIST_SIZE = 30; // In each of the lists people can look through
const NEW_WITHIN = 45 * DAY;
const LOOKUPS = 10; // Albums in one request to Apple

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
    orNothing(ask(`https://rss.marketingtools.apple.com/api/v2/${country}/music/most-played/${country === "us" ? 100 : 50}/albums.json`).then((res) => res.json()))
  );
  if (charts.filter(Boolean).length < COUNTRIES.length / 2) throw new Error("Most album charts didn't answer");
  const albums = new Map();
  for (const entry of charts.flatMap((chart, index) => chart?.feed.results.map((entry, place) => ({ ...entry, country: COUNTRIES[index], usPlace: COUNTRIES[index] === "us" ? place : undefined })) ?? [])) {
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

let latest = []; // Every ranked album of the last fetchTrendingAlbums, for fetchAlbumLists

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
    if (row) ranked.push({ entry, artistId, albumId: row.id, daily: row.daily, total: row.total, updated: lists.get(artistId).updated });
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
  latest = [...new Map(ranked.sort((a, b) => a.daily - b.daily || a.entry.countries - b.entry.countries).map((album) => [album.albumId, album])).values()].reverse();
  const albums = await each(latest.slice(0, size), async ({ entry, artistId, albumId, daily }) => {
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

// The IDs in each list, from number one down: the most streamed worldwide, what's played most in the US (Apple's
// own order), and the most streamed of what just came out.
export const pickLists = (ranked, now = Date.now()) => {
  const idsOf = (albums) => albums.slice(0, LIST_SIZE).map(({ albumId }) => albumId);
  return {
    global: idsOf(ranked),
    us: idsOf(ranked.filter(({ entry }) => entry.usPlace !== undefined).sort((a, b) => a.entry.usPlace - b.entry.usPlace)),
    new: idsOf(ranked.filter(({ entry }) => now - Date.parse(entry.releaseDate) < NEW_WITHIN)),
  };
};

// Each album's most streamed song that has a preview, by the album's ID. One request to Apple for every few albums.
const findHits = async (albums) => {
  const groups = Object.values(Object.groupBy(albums, ({ entry }) => entry.country)).flatMap((same) =>
    Array.from({ length: Math.ceil(same.length / LOOKUPS) }, (_, index) => same.slice(index * LOOKUPS, (index + 1) * LOOKUPS))
  );
  const tracks = [];
  for (const group of groups) {
    const params = new URLSearchParams({ id: group.map(({ entry }) => entry.id).join(), entity: "song", limit: "200", country: group[0].entry.country });
    const answer = await orNothing(ask(`https://itunes.apple.com/lookup?${params}`).then((res) => res.json()));
    tracks.push(...(answer?.results ?? []).filter(({ kind, previewUrl }) => kind === "song" && previewUrl));
  }
  const pages = new Map(await each([...new Set(albums.map(({ artistId }) => artistId))], async (id) => [
    id,
    await orNothing(ask(`https://kworb.net/spotify/artist/${id}_songs.html`).then((res) => res.text()).then(readList)),
  ]));
  return new Map(albums.flatMap(({ entry, artistId, albumId }) => {
    const songs = tracks
      .filter(({ collectionId }) => String(collectionId) === entry.id)
      .map(({ trackName, trackViewUrl, previewUrl }) => ({ name: trackName, apple: { url: trackViewUrl, preview: previewUrl } }));
    const [hit] = matchSongs(songs, pages.get(artistId)?.rows ?? []).sort((a, b) => b.streams - a.streams);
    return hit ? [[albumId, hit]] : [];
  }));
};

// More albums than the top ones, to look through by place: { albumLists, moreAlbums }, without the ones in `trending`.
// Call it after fetchTrendingAlbums. Albums nobody can hear are left out.
export const fetchAlbumLists = async (trending) => {
  const known = new Set(trending.map(({ albumId }) => albumId));
  const lists = pickLists(latest);
  const wanted = new Set(Object.values(lists).flat());
  const more = latest.filter(({ albumId, total }) => wanted.has(albumId) && !known.has(albumId) && total);
  const hits = await findHits(more);
  const moreAlbums = (await each(more.filter(({ albumId }) => hits.has(albumId)), async ({ entry, artistId, albumId, daily, total, updated }) => {
    const look = await orNothing(fetchLook(albumId));
    if (!look) return null;
    const artist = entry.artistName;
    return {
      appleId: entry.id,
      country: entry.country,
      albumId,
      ...look,
      name: decode(look.name),
      artist,
      artistId,
      date: Date.parse(entry.releaseDate),
      year: Number(entry.releaseDate.slice(0, 4)),
      streams: total,
      daily: { streams: daily, updated },
      song: { ...hits.get(albumId), albumId, artist, artistId, image: look.image },
    };
  })).filter(Boolean);
  for (const { albumId } of moreAlbums) known.add(albumId);
  const albumLists = Object.fromEntries(Object.entries(lists).map(([name, ids]) => [name, ids.filter((id) => known.has(id))]));
  if (albumLists.global.length < 15 || albumLists.us.length < 10) throw new Error("Too few albums for the lists");
  return { albumLists, moreAlbums };
};
