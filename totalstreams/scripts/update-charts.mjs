// Rebuilds src/charts.json, the data behind the home page.
// Run `npm run charts` (needs RAPIDAPI_KEY in .env.local). It uses one RapidAPI request per
// artist, one per trending album, and one more for each album that is new to the chart.
// The artists' own albums and songs barely move, so those are refreshed every second week.
// `npm run charts -- --trending` skips them, and `-- --all` refreshes them regardless.
import { readFile, writeFile } from "node:fs/promises";
import { loadEnv } from "vite";
import { addAppleSongs } from "./apple-songs.mjs";

const HOST = "spotify23.p.rapidapi.com";
const OUT = new URL("../src/charts.json", import.meta.url);
const SIZE = 20;

// Apple's public chart needs no key. Only recent releases count as trending, which also
// leaves out the sleep sounds and older albums that are always on it.
const TRENDING_CHART = "https://rss.marketingtools.apple.com/api/v2/us/music/most-played/50/albums.json";
const TRENDING_SIZE = 10;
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
if (!key) throw new Error("Set RAPIDAPI_KEY in .env.local first");

let remaining;
const get = async (path) => {
  const res = await fetch(`https://${HOST}/${path}`, {
    headers: { "x-rapidapi-key": key, "x-rapidapi-host": HOST },
    signal: AbortSignal.timeout(15000),
  });
  remaining = res.headers.get("x-ratelimit-requests-remaining") ?? remaining;
  if (!res.ok) throw new Error(`${path}: RapidAPI answered ${res.status}`);
  const body = await res.json();
  return body.data ?? body;
};

const fetchArtist = async (id) => {
  const artist = (await get(`artist_overview/?id=${id}`))?.artist;
  if (!artist?.discography) throw new Error(`Artist ${id}: no data`);
  return artist;
};

// An album's total streams, and the Spotify ID of its artist (taken from the tracks).
const fetchAlbum = async ({ albumId: id, artist }) => {
  const tracks = (await get(`album_tracks/?id=${id}&offset=0&limit=300`))?.album?.tracks?.items;
  const total = tracks?.reduce((sum, { track }) => sum + (Number(track.playcount) || 0), 0);
  if (!total) throw new Error(`Album ${id}: no stream counts`);
  const credits = tracks.flatMap(({ track }) => track.artists?.items ?? []);
  const match =
    credits.find(({ profile }) => simplify(profile.name) === simplify(artist)) ??
    credits.find(({ profile }) => simplify(artist).includes(simplify(profile.name)));
  return { streams: total, artistId: match?.uri.split(":").pop() };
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

const simplify = (text) =>
  text
    .normalize("NFKD")
    .replace(/\(.*?\)|\[.*?\]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

// Finds a chart album on Spotify, reusing last time's match when there is one.
const matchAlbum = async (entry) => {
  const known = previous.trending?.find((album) => album.appleId === entry.id);
  if (known) return known;

  const query = new URLSearchParams({
    q: `${entry.name.replace(/\(.*?\)|\[.*?\]/g, "")} ${entry.artistName}`,
    type: "albums",
    offset: "0",
    limit: "10",
    numberOfTopResults: "10",
  });
  const res = await get(`search/?${query}`);
  const candidates = (res.albums?.items ?? [])
    .map(({ data }) => data)
    .filter(
      (album) =>
        simplify(album.name) === simplify(entry.name) &&
        album.artists.items.some(({ profile }) => simplify(entry.artistName).includes(simplify(profile.name)))
    );
  // Prefer the same edition, such as "(Deluxe)".
  const album = candidates.find(({ name }) => name.toLowerCase() === entry.name.toLowerCase()) ?? candidates[0];
  if (!album) return console.warn(`Not found on Spotify: ${entry.name} by ${entry.artistName}`);
  return {
    appleId: entry.id,
    albumId: album.uri.split(":").pop(),
    name: album.name,
    artist: entry.artistName,
    image: cover(album),
    date: Date.parse(entry.releaseDate),
    year: Number(entry.releaseDate.slice(0, 4)),
  };
};

const fetchTrending = async () => {
  const res = await fetch(TRENDING_CHART, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Trending chart answered ${res.status}`);
  const recent = (await res.json()).feed.results.filter(
    ({ releaseDate }) => Date.now() - Date.parse(releaseDate) < TRENDING_MAX_AGE
  );

  const trending = [];
  for (let i = 0; i < recent.length && trending.length < TRENDING_SIZE; ) {
    const batch = recent.slice(i, (i += Math.min(4, TRENDING_SIZE - trending.length)));
    const found = await Promise.all(
      batch.map(async (entry) => {
        try {
          const album = await matchAlbum(entry);
          return album && { ...album, ...(await fetchAlbum(album)) };
        } catch (error) {
          console.warn(`${entry.name}: ${error.message}`);
        }
      })
    );
    trending.push(...found.filter(Boolean));
  }
  if (trending.length < 5) throw new Error(`Only ${trending.length} trending albums found`);
  return trending;
};

const now = new Date().toISOString();
const save = async (charts) => {
  const topSongs = await addAppleSongs(charts.topSongs, previous.topSongs);
  await writeFile(OUT, JSON.stringify({ updated: now, ...charts, topSongs }, null, 2) + "\n");
  if (remaining) console.log(`RapidAPI requests left this month: ${remaining}`);
};

const trending = await fetchTrending();
console.log(`Trending: ${trending.map(({ name }) => name).join(", ")}`);
const artistsAge = Date.now() - Date.parse(previous.artistsUpdated ?? 0);
if (process.argv.includes("--trending") || (artistsAge < ARTISTS_MAX_AGE && !process.argv.includes("--all"))) {
  const { artistsUpdated, newReleases, topAlbums, topSongs } = previous;
  await save({ artistsUpdated, trending, newReleases, topAlbums, topSongs });
  console.log("Kept the artists' albums and songs from last time");
  process.exit();
}

const artists = await inBatches(ARTISTS, fetchArtist);

const releases = artists.flatMap((artist) =>
  [artist.discography.latest, ...artist.discography.popularReleases.items.map((i) => i.releases.items[0])]
    .filter((r) => r?.id && r.date?.year && cover(r))
    .map((r, rank) => ({
      albumId: r.id,
      name: r.name,
      artist: artist.profile.name,
      image: cover(r),
      type: r.type,
      date: dateOf(r),
      year: r.date.year,
      rank,
    }))
);
const card = ({ albumId, name, artist, image, type, date, year }) => ({ albumId, name, artist, image, type, date, year });

const newReleases = uniqueBy(releases, "albumId")
  .sort((a, b) => b.date - a.date)
  .slice(0, SIZE)
  .map(card);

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

const topSongs = uniqueBy(
  artists.flatMap((artist) =>
    artist.discography.topTracks.items.map(({ track }) => ({
      id: track.id,
      albumId: track.album?.uri?.split(":").pop(),
      name: track.name,
      artist: track.artists?.items?.[0]?.profile?.name ?? artist.profile.name,
      image: cover(track.album ?? {}),
      streams: Number(track.playcount),
    }))
  ),
  "id"
)
  .filter((s) => s.albumId && s.image)
  .sort((a, b) => b.streams - a.streams)
  .slice(0, SIZE);

for (const [name, list] of Object.entries({ newReleases, topAlbums, topSongs })) {
  if (list.length < 10) throw new Error(`Only ${list.length} ${name}; charts.json left as it was`);
}

await save({ artistsUpdated: now, trending, newReleases, topAlbums, topSongs });
console.log(`Saved charts from ${artists.map((a) => a.profile.name).join(", ")}`);
