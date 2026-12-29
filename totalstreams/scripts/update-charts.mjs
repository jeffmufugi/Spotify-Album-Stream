// Rebuilds src/charts.json, the data behind the home page charts.
// Run `npm run charts` (needs RAPIDAPI_KEY in .env.local). Uses one request per artist.
import { writeFile } from "node:fs/promises";
import { loadEnv } from "vite";

const HOST = "spotify23.p.rapidapi.com";
const OUT = new URL("../src/charts.json", import.meta.url);
const SIZE = 20;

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

const fetchArtist = async (id) => {
  const res = await fetch(`https://${HOST}/artist_overview/?id=${id}`, {
    headers: { "x-rapidapi-key": key, "x-rapidapi-host": HOST },
    signal: AbortSignal.timeout(15000),
  });
  const artist = res.ok && (await res.json()).data?.artist;
  if (!artist?.discography) throw new Error(`Artist ${id}: RapidAPI answered ${res.status}`);
  return artist;
};

const cover = (item) => {
  const sources = item.coverArt?.sources ?? [];
  return (sources.find((s) => s.width === 300) ?? sources[0])?.url;
};
const dateOf = ({ date }) => Date.UTC(date.year, (date.month ?? 1) - 1, date.day ?? 1);
const uniqueBy = (list, id) => [...new Map(list.map((x) => [x[id], x])).values()];

const artists = [];
for (const id of ARTISTS) {
  artists.push(await fetchArtist(id));
  await new Promise((resolve) => setTimeout(resolve, 300));
}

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
      rank,
    }))
);
const card = ({ albumId, name, artist, image }) => ({ albumId, name, artist, image });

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

const charts = { updated: new Date().toISOString().slice(0, 10), newReleases, topAlbums, topSongs };
await writeFile(OUT, JSON.stringify(charts, null, 2) + "\n");
console.log(`Saved charts from ${artists.map((a) => a.profile.name).join(", ")}`);
