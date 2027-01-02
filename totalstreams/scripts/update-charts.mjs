// Rebuilds src/charts.json, the data behind the home page.
// Run `npm run charts` (needs RAPIDAPI_KEY in .env.local). It uses one RapidAPI request per
// artist, up to four for new albums the free lists don't have yet, one for each trending album they can't count, and one per
// artist with a trending song that is on none of those albums (about 10). The artists' refresh also
// uses one for each of the most streamed albums (22). Tour dates come with the artists, and take a
// few more for trending artists seen for the first time or whose saved dates have run out.
// The artists' own albums and songs barely move, so those are refreshed every second week.
// `npm run charts -- --daily` only updates the trending albums and the songs' and albums' totals, all from free lists.
// `npm run charts -- --trending` skips them, and `-- --all` refreshes them regardless.
import { readFile, writeFile } from "node:fs/promises";
import { loadEnv } from "vite";
import { findByKey } from "../api/_artists.js";
import { fetchFreeAlbum } from "../api/_freeAlbum.js";
import { keepBefore } from "../src/chartMoves.js";
import { toTour, upcoming } from "../src/tour.js";
import { addAppleSongs, addFromAlbums } from "./apple-songs.mjs";
import { fetchAlbumSales } from "./album-sales.mjs";
import { updateNumberOnes } from "./number-ones.mjs";
import { fetchComebacks } from "./comebacks.mjs";
import { fetchDcShows } from "./dc-shows.mjs";
import { addGenres } from "./genres.mjs";
import { saveSimilar, similarOf } from "./similar.mjs";
import { steady, steadyFetch } from "./steady.js";
import { freshTotals } from "./totals.mjs";
import { fetchAlbumLists, fetchTrendingAlbums, simplify } from "./trending-albums.mjs";

const HOST = "spotify23.p.rapidapi.com";
const OUT = new URL("../src/charts.json", import.meta.url);
const SIZE = 20;
const MIX_PER_ARTIST = 6;

const TRENDING_SIZE = 10;
// Apple's public chart needs no key. Only recent releases count as trending.
const SONG_CHART = "https://rss.marketingtools.apple.com/api/v2/us/music/most-played/100/songs.json";
const SONGS_PER_ARTIST = 3;
const TOUR_MAX_AGE = 28 * 24 * 60 * 60 * 1000;
const TOUR_LOOKUPS = 8;
const ARTISTS_MAX_AGE = 13 * 24 * 60 * 60 * 1000;
const TRENDING_MAX_AGE = 365 * 24 * 60 * 60 * 1000;

const ARTISTS = [
  "3TVXtAsR1Inumwj472S9r4", // Drake
  "2YZyLoL8N0Wb9xBt1NhZWg", // Kendrick Lamar
  "6qqNVTkY8uBg9cP3Jd7DAH", // Billie Eilish
  "7tYKF4w9nC0nq9CsPZTHyP", // SZA
  "4V8LLVI7PbaPR0K2TGSxFF", // Tyler, The Creator
  "66CXWjxzNUsdJxJ2JdwvnR", // Ariana Grande
  "3eVa5w3URK5duf6eyVDbu9", // ROSÉ
  "1HY2Jd0NmPuamShAr6KMms", // Lady Gaga
  "7GlBOeep6PqTfFi59PTUUN", // Chappell Roan
  "06HL4z0CvFAxyc27GXpf02", // Taylor Swift
  "1Xyo4u8uXC1ZmMpatF05PJ", // The Weeknd
  "4q3ewBCX7sLwd24euuV69X", // Bad Bunny
  "0du5cEVh5yTK9QJze8zA0C", // Bruno Mars
];

const key =
  process.env.RAPIDAPI_KEY || loadEnv("development", process.cwd(), "RAPIDAPI_").RAPIDAPI_KEY;
const isDaily = process.argv.includes("--daily");
if (!key && !isDaily) throw new Error("Set RAPIDAPI_KEY in .env.local first");

let remaining; // Unknown until the first answer
const get = async (path) => {
  if (isDaily) throw new Error(`${path}: the daily update uses no lookups`);
  if (Number(remaining) <= 0) throw new Error(`${path}: no lookups left this month`); // Extra ones cost money
  const res = await steadyFetch(`https://${HOST}/${path}`, {
    headers: { "x-rapidapi-key": key, "x-rapidapi-host": HOST },
    again: [401], // It sometimes refuses a good key for a moment
    mayRepeat: () => !(Number(remaining) <= 0),
  });
  remaining = res.headers.get("x-ratelimit-requests-remaining") ?? remaining;
  if (!res.ok) throw new Error(`${path}: RapidAPI answered ${res.status}`);
  const body = await res.json();
  return body.data ?? body;
};

const tours = new Map(); // The shows of every artist fetched below, by artist ID
const similar = new Map(); // And who their fans also like

const fetchArtist = async (id) => {
  const artist = (await get(`artist_overview/?id=${id}`))?.artist;
  if (!artist?.discography) throw new Error(`Artist ${id}: no data`);
  tours.set(id, {
    artistId: id,
    artist: artist.profile.name,
    image: artist.visuals?.avatarImage?.sources?.[0]?.url,
    checked: Date.now(),
    ...toTour(artist),
  });
  similar.set(id, similarOf(artist));
  return artist;
};

// A track as the lists keep it. Tracks of an album don't mention the album.
const toSong = (track, { albumId, image } = {}) => {
  const artists = (track.artists?.items ?? []).map(({ uri, profile }) => ({ name: profile.name, id: uri.split(":").pop() }));
  return {
    id: track.id ?? track.uri.split(":").pop(),
    albumId: albumId ?? track.album?.uri?.split(":").pop(),
    name: track.name,
    artist: artists[0]?.name,
    artistId: artists[0]?.id,
    artists,
    image: image ?? cover(track.album ?? {}),
    streams: Number(track.playcount),
  };
};

// An album's total streams and most played song, and the Spotify ID of its artist (taken from the tracks).
const fetchAlbum = async ({ albumId: id, artist, image }) => {
  const tracks = (await get(`album_tracks/?id=${id}&offset=0&limit=300`))?.album?.tracks?.items;
  const total = tracks?.reduce((sum, { track }) => sum + (Number(track.playcount) || 0), 0);
  if (!total) throw new Error(`Album ${id}: no stream counts`);
  const credits = tracks.flatMap(({ track }) => track.artists?.items ?? []);
  const match =
    credits.find(({ profile }) => simplify(profile.name) === simplify(artist)) ??
    credits.find(({ profile }) => simplify(artist).includes(simplify(profile.name)));
  const top = tracks.map(({ track }) => track).sort((a, b) => Number(b.playcount) - Number(a.playcount))[0];
  const song = { id: top.uri.split(":").pop(), albumId: id, name: top.name, artist, image, streams: Number(top.playcount) };
  const artistId = match?.uri.split(":").pop();
  const songs = tracks.map(({ track }) => toSong(track, { albumId: id, image }));
  return { streams: total, artistId, song: { ...song, artistId }, songs };
};

// Runs a few requests at a time, keeping the results in order.
const inBatches = async (list, run, size = 4) => {
  const results = [];
  for (let i = 0; i < list.length; i += size) {
    results.push(...(await Promise.all(list.slice(i, i + size).map(run))));
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return results;
};

const cover = (item) => {
  const sources = item.coverArt?.sources ?? [];
  return (sources.find((s) => s.width === 300) ?? sources[0])?.url;
};
const dateOf = ({ date }) => Date.UTC(date.year, (date.month ?? 1) - 1, date.day ?? 1);
const uniqueBy = (list, id) => [...new Map(list.map((x) => [x[id], x])).values()];

const previous = JSON.parse(await readFile(OUT, "utf8"));

// Finds an album on Spotify that isn't on the free lists yet, with its streams so far. Reuses last time's match when there is one.
const countAlbum = async ({ id, name, artistName }) => {
  const last = previous.trending?.find(({ appleId }) => appleId === id);
  if (isDaily && last) return last;
  let albumId = previous.trending?.find(({ appleId }) => appleId === id)?.albumId;
  if (!albumId) {
    const query = new URLSearchParams({
      q: `${name.replace(/\(.*?\)|\[.*?\]/g, "")} ${artistName}`,
      type: "albums",
      offset: "0",
      limit: "10",
      numberOfTopResults: "10",
    });
    const candidates = ((await get(`search/?${query}`)).albums?.items ?? [])
      .map(({ data }) => data)
      .filter(
        (album) =>
          simplify(album.name) === simplify(name) &&
          album.artists.items.some(({ profile }) => simplify(artistName).includes(simplify(profile.name)))
      );
    // Prefer the same edition, such as "(Deluxe)".
    const album = candidates.find((album) => album.name.toLowerCase() === name.toLowerCase()) ?? candidates[0];
    if (!album) throw new Error(`Not found on Spotify: ${name} by ${artistName}`);
    albumId = album.uri.split(":").pop();
  }
  const { streams } = await fetchAlbum({ albumId, artist: artistName });
  return { albumId, streams };
};

// The same as fetchAlbum, from the free lists.
const countFree = async (album) => {
  const { albumId, artist, artistId, image } = album;
  const { total, songs } = await fetchFreeAlbum(album);
  const list = songs.map(({ id, name, streams }) => ({ id, albumId, name, artist, artistId, artists: [{ name: artist, id: artistId }], image, streams }));
  const { artists, ...song } = list.reduce((most, one) => (one.streams > most.streams ? one : most));
  return { streams: total, song, songs: list };
};

// The ranked albums, each with its total streams and songs.
const fetchTrending = async () => {
  // The daily update can't look up what the free lists don't have, so it has a few to spare.
  const ranked = await fetchTrendingAlbums(TRENDING_SIZE + (isDaily ? 4 : 0), countAlbum);
  const found = await inBatches(ranked, async ({ daily, ...album }) => {
    try {
      const { artistId, ...counted } = await countFree(album).catch((error) => {
        console.warn(error.message);
        return fetchAlbum(album);
      });
      return { ...album, ...counted, artistId: artistId ?? album.artistId };
    } catch (error) {
      console.warn(`${album.name}: ${error.message}`);
      const last = previous.trending.find(({ albumId }) => albumId === album.albumId);
      return last && { ...last, songs: [] };
    }
  });
  const trending = found.filter(Boolean).slice(0, TRENDING_SIZE);
  if (trending.length < TRENDING_SIZE / 2) throw new Error(`Only ${trending.length} trending albums found`);
  return trending;
};

// The most played recent songs on Apple Music, with their Spotify streams: from the trending albums
// when they're on one, or else from the artist's current top songs.
const fetchTrendingSongs = async (albumSongs) => {
  const res = await steadyFetch(SONG_CHART);
  if (!res.ok) throw new Error(`Song chart answered ${res.status}`);
  const entries = (await res.json()).feed.results.filter(
    ({ releaseDate, artistId }) => artistId && Date.now() - Date.parse(releaseDate) < TRENDING_MAX_AGE
  );
  const spotify = await steady(() => findByKey("P2850", [...new Set(entries.map(({ artistId }) => artistId))]));

  const topSongsOf = new Map();
  let failed = false;
  const counts = {};
  const found = [];
  for (const { name, artistName, artistId } of entries) {
    if (found.length === SIZE) break;
    if (counts[artistId] >= SONGS_PER_ARTIST) continue;
    const id = spotify[artistId]?.id;
    const find = (songs) =>
      songs.find(
        (song) =>
          simplify(song.name) === simplify(name) &&
          song.artists.some((artist) => (id ? artist.id === id : simplify(artistName).startsWith(simplify(artist.name))))
      );
    let song = find(albumSongs);
    if (!song && id) {
      if (!topSongsOf.has(id)) {
        const artist = await fetchArtist(id).catch((error) => {
          failed = true;
          console.warn(`${artistName}: ${error.message}`);
        });
        topSongsOf.set(id, (artist?.discography.topTracks?.items ?? []).map(({ track }) => toSong(track)));
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      song = find(topSongsOf.get(id));
    }
    song ??= find(previous.trendingSongs ?? []);
    if (!song?.streams || !song.image || found.some((other) => other.id === song.id)) continue;
    counts[artistId] = (counts[artistId] ?? 0) + 1;
    found.push(song);
  }
  if (failed && found.length < (previous.trendingSongs?.length ?? 0)) throw new Error(`Some artists couldn't be looked up`);
  if (found.length < 10) throw new Error(`Only ${found.length} trending songs found`);
  return found.sort((a, b) => b.streams - a.streams);
};

const card = ({ albumId, name, artist, artistId, image, type, date, year }) => ({ albumId, name, artist, artistId, image, type, date, year });

// The artists' own releases together with the trending albums, newest first. Other versions of the
// same release are left out.
const mergeReleases = (releases, trending) => {
  const seen = new Set();
  return [...releases, ...trending.map(card)]
    .sort((a, b) => b.date - a.date)
    .filter(({ artist, name }) => {
      const version = `${simplify(artist)}/${simplify(name) || name}`;
      return !seen.has(version) && seen.add(version);
    })
    .slice(0, SIZE);
};

// The most streamed albums of all time, by any artist, in the edition with the most streams. The
// list in charts.json was picked by hand from Wikipedia's top 50 and has two more than the page
// shows; this brings its streams up to date.
const refreshStreams = async (list) => {
  const albums = await inBatches(
    list,
    async (album) => {
      try {
        return { ...album, streams: (await fetchAlbum(album)).streams };
      } catch (error) {
        console.warn(`Kept last time's streams. ${error.message}`);
        return album;
      }
    },
    2
  );
  return albums.sort((a, b) => b.streams - a.streams);
};

// Everyone's shows: the ones that came with the artists fetched this time, and the saved ones.
const refreshTours = async (trending) => {
  const saved = new Map((previous.tours ?? []).map((tour) => [tour.artistId, tour]));
  const isStale = (id) => {
    const tour = saved.get(id);
    return !tour || Date.now() - tour.checked > TOUR_MAX_AGE || (tour.total > 0 && upcoming(tour).dates.length < 2);
  };
  const touring = [...saved.values()].filter(({ total }) => total > 0).map(({ artistId }) => artistId);
  const ids = [...new Set([...trending.map(({ artistId }) => artistId), ...touring])].filter(
    (id) => id && !tours.has(id) && isStale(id)
  );
  await inBatches(
    ids.slice(0, TOUR_LOOKUPS),
    (id) => fetchArtist(id).catch((error) => console.warn(`Kept last time's shows. ${error.message}`)),
    2
  );
  return [...new Map([...saved, ...tours]).values()].filter(({ checked }) => Date.now() - checked < 2 * TOUR_MAX_AGE);
};

const now = new Date().toISOString();
const save = async ({ newReleases, trending, trendingSongs, topSongs, mix, ...charts }) => {
  const hits = trending.map(({ song }) => song);
  const before = [...previous.trending.map(({ song }) => song), ...previous.topSongs, ...(previous.mix ?? []), ...(previous.trendingSongs ?? [])].filter(Boolean);
  const songs = await addAppleSongs(uniqueBy([...topSongs, ...mix, ...hits, ...trendingSongs], "id"), before);
  const withApple = (list) => list.map(({ id }) => songs.find((song) => song.id === id));
  const tours = await refreshTours(trending);
  const dcShows = await fetchDcShows(tours, previous.dcShows).catch((error) => {
    console.warn(`Kept last time's DC shows. ${error.message}`);
    return previous.dcShows ?? [];
  });
  const touring = await addGenres([...tours, ...dcShows], [...(previous.tours ?? []), ...(previous.dcShows ?? [])]);
  const next = {
    updated: now,
    before: keepBefore(previous, now),
    ...charts,
    tours: touring.slice(0, tours.length),
    dcShows: touring.slice(tours.length).filter(({ genre }) => genre !== "Comedy"),
    newReleases: mergeReleases(newReleases, trending),
    trending: await addFromAlbums(trending.map((album) => ({ ...album, song: withApple([album.song])[0] }))),
    trendingSongs: trendingSongs.map((song) => ({ ...song, apple: withApple([song])[0].apple })),
    topSongs: withApple(topSongs),
    mix: withApple(mix).filter(({ apple }) => apple?.preview), // These are for playing
    comebacks,
    albumSales,
    ...wider,
  };
  await writeFile(OUT, JSON.stringify(next, null, 2) + "\n");
  await saveSimilar(similar);
  if (remaining) console.log(`RapidAPI requests left this month: ${remaining}`);
};

const albums = await fetchTrending();
const trending = albums.map(({ songs, ...album }) => album);
// More of them to look through, worldwide, in the US and just out
const wider = await fetchAlbumLists(trending).catch((error) => {
  console.warn(`Kept last time's album lists. ${error.message}`);
  const { albumLists, moreAlbums } = previous;
  return { albumLists, moreAlbums };
});
// Old songs that only just reached the daily charts
const comebacks = await fetchComebacks(previous.comebacks)
  .then((songs) => addAppleSongs(songs, previous.comebacks))
  .catch((error) => {
    console.warn(`Kept last time's comebacks. ${error.message}`);
    return previous.comebacks ?? [];
  });
// The No. 1 albums, for album pages and the charts
await updateNumberOnes().catch((error) => console.warn(`Kept last time's No. 1 albums. ${error.message}`));
const albumSales = await fetchAlbumSales(previous.albumSales).catch((error) => {
  console.warn(`Kept last time's album sales. ${error.message}`);
  return previous.albumSales ?? [];
});
if (isDaily) {
  const { trendingSongs, topSongs, streamedAlbums } = await freshTotals(previous);
  const known = new Map([...previous.trending.map(({ song }) => song), ...previous.trendingSongs, ...previous.topSongs].filter((song) => song?.apple).map((song) => [song.id, song.apple]));
  const isNew = ({ id }) => !known.has(id);
  const hits = trending.map(({ song }) => song);
  for (const { id, apple } of await addAppleSongs(hits.filter(isNew))) if (apple) known.set(id, apple);
  const next = {
    ...previous,
    updated: now,
    before: keepBefore(previous, now),
    newReleases: mergeReleases(previous.newReleases, trending),
    trending: await addFromAlbums(trending.map((album) => ({ ...album, song: { ...album.song, apple: known.get(album.song.id) } }))),
    trendingSongs,
    topSongs,
    streamedAlbums,
    comebacks,
    albumSales,
    ...wider,
  };
  await writeFile(OUT, JSON.stringify(next, null, 2) + "\n");
  console.log(`Daily update: ${trending.map(({ name }) => name).join(", ")}`);
  process.exit();
}
const trendingSongs = await fetchTrendingSongs(albums.flatMap(({ songs }) => songs)).catch((error) => {
  console.warn(`Kept last time's trending songs. ${error.message}`);
  return previous.trendingSongs ?? [];
});
console.log(`Trending: ${trending.map(({ name }) => name).join(", ")}`);
const artistsAge = Date.now() - Date.parse(previous.artistsUpdated ?? 0);
if (process.argv.includes("--trending") || (artistsAge < ARTISTS_MAX_AGE && !process.argv.includes("--all"))) {
  const { artistsUpdated, newReleases, topAlbums, topSongs, streamedAlbums, mix = [] } = previous;
  await save({ artistsUpdated, trending, trendingSongs, newReleases, topAlbums, topSongs, streamedAlbums, mix });
  console.log("Kept the artists' albums and songs from last time");
  process.exit();
}

const artists = await inBatches(ARTISTS, async (id) => ({ ...(await fetchArtist(id)), id }));

const releases = artists.flatMap((artist) =>
  [artist.discography.latest, ...artist.discography.popularReleases.items.map((i) => i.releases.items[0])]
    .filter((r) => r?.id && r.date?.year && cover(r))
    .map((r, rank) => ({
      albumId: r.id,
      name: r.name,
      artist: artist.profile.name,
      artistId: artist.id,
      image: cover(r),
      type: r.type,
      date: dateOf(r),
      year: r.date.year,
      rank,
    }))
);
const newReleases = uniqueBy(releases, "albumId").map(card);

// Every artist's most popular album first, then their second, and so on.
const topAlbums = uniqueBy(
  artists.flatMap((artist) =>
    releases
      .filter((r) => r.artist === artist.profile.name && r.type === "ALBUM")
      .map((r, place) => ({ ...r, place }))
  ),
  "albumId"
)
  .sort((a, b) => a.place - b.place)
  .slice(0, SIZE)
  .map(card);

const songsByArtist = uniqueBy(
  artists.flatMap((artist) =>
    artist.discography.topTracks.items.map(({ track }) => ({
      id: track.id,
      albumId: track.album?.uri?.split(":").pop(),
      name: track.name,
      artist: track.artists?.items?.[0]?.profile?.name ?? artist.profile.name,
      artistId: track.artists?.items?.[0]?.uri?.split(":").pop() ?? artist.id,
      image: cover(track.album ?? {}),
      streams: Number(track.playcount),
      rank: artist.discography.topTracks.items.findIndex((item) => item.track.id === track.id),
    }))
  ),
  "id"
).filter((s) => s.albumId && s.image);
const withoutRank = ({ rank, ...song }) => song;

const topSongs = [...songsByArtist].sort((a, b) => b.streams - a.streams).slice(0, SIZE).map(withoutRank);
// Every artist's current favorites, for the Discover page's player.
const mix = songsByArtist.filter(({ rank }) => rank < MIX_PER_ARTIST).map(withoutRank);

for (const [name, list] of Object.entries({ newReleases, topAlbums, topSongs, mix })) {
  if (list.length < 10) throw new Error(`Only ${list.length} ${name}; charts.json left as it was`);
}

const streamedAlbums = await refreshStreams(previous.streamedAlbums);

await save({ artistsUpdated: now, trending, trendingSongs, newReleases, topAlbums, topSongs, streamedAlbums, mix });
console.log(`Saved charts from ${artists.map((a) => a.profile.name).join(", ")}`);
