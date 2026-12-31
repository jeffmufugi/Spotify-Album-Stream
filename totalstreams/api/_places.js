import { getCache } from "@vercel/functions";
import { plain, songKey } from "../src/appleMusic.js";
import weekly from "../src/charts.json" with { type: "json" };
import { readChart } from "../src/dailyChart.js";

// Spotify's daily top songs, worldwide and in the US, from Kworb. Covers come from Spotify's link previews, and
// 30-second previews from Apple Music. All free, and part of [route].js, as /api/places.
const PLACES = { global: "global", us: "us" };
const MOST = 10;
const APPLE_CHART = "https://rss.marketingtools.apple.com/api/v2/us/music/most-played/100/songs.json";
const HEADERS = { "User-Agent": "music-stats-site/1.0" };
const DAY = 24 * 60 * 60; // Seconds
const SEARCHES = 14; // Apple allows about 20 requests a minute
// What the weekly charts already found.
const known = new Map([...weekly.mix, ...weekly.topSongs, ...weekly.trendingSongs].map(({ id, image, apple }) => [id, { image, ...apple }]));

const cache = {
  get: (key) => getCache().get(key).catch(() => null),
  set: (key, value, ttl) => getCache().set(key, value, { ttl }).catch(() => {}),
};
const ask = async (url, timeout = 6000) => {
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return response;
};
const askApple = async (path, params) => (await (await ask(`https://itunes.apple.com/${path}?${new URLSearchParams({ country: "US", ...params })}`)).json()).results;
const warn = (error) => console.error(`places: ${error.message}`);

// Each place's last good chart, for when Kworb can't be reached.
const fetchPlace = async ([place, page]) => {
  const key = `place-${place}`;
  try {
    const chart = readChart(await (await ask(`https://kworb.net/spotify/country/${page}_daily.html`)).text(), 100);
    chart.hundredth = chart.songs[99]?.day;
    chart.songs = chart.songs.slice(0, MOST);
    if (!chart.date || chart.songs.length < MOST) throw new Error(`Kworb's ${place} chart has ${chart.songs.length} songs`);
    await cache.set(key, chart, 3 * DAY);
    return [place, chart, true];
  } catch (error) {
    warn(error);
    return [place, await cache.get(key), false];
  }
};

const fetchCover = async (id) => {
  const { thumbnail_url: url } = await (await ask(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${id}`)).json();
  return url?.replace(/^https:\/\/[^/]+/, "https://i.scdn.co");
};

const addCovers = async (songs, extras) => {
  const waiting = songs.filter(({ id }) => !extras[id].image);
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (waiting.length > 0) {
        const { id } = waiting.shift();
        const image = await fetchCover(id).catch(warn);
        if (image) extras[id] = { ...extras[id], image };
      }
    })
  );
};

// Most are on Apple's own chart, so one request has all of theirs. The rest are searched for, one request each.
const isBy = (artistName, artist) => plain(artistName).includes(plain(artist));
const addPreviews = async (songs, extras) => {
  const now = Date.now();
  const waiting = songs.filter(({ id }) => !extras[id].preview && !(now - extras[id].tried < DAY * 1000));
  if (waiting.length === 0) return;
  const keep = (id, { trackViewUrl, previewUrl, collectionName }) => (extras[id] = { ...extras[id], url: trackViewUrl, preview: previewUrl, album: collectionName });

  const { feed } = await (await ask(APPLE_CHART)).json();
  const listed = waiting.flatMap((song) => {
    const entry = feed.results.find(({ name, artistName }) => songKey(name) === songKey(song.name) && isBy(artistName, song.artist));
    return entry ? [[song.id, entry.id]] : [];
  });
  const found = listed.length > 0 ? await askApple("lookup", { id: listed.map(([, id]) => id).join(), entity: "song" }) : [];
  for (const [id, appleId] of listed) {
    const match = found.find(({ trackId }) => String(trackId) === appleId);
    if (match?.previewUrl) keep(id, match);
  }

  const missing = waiting.filter(({ id }) => !extras[id].preview).slice(0, SEARCHES);
  await Promise.all(
    missing.map(async ({ id, name, artist }) => {
      const results = await askApple("search", { term: `${name} ${artist}`, entity: "song", limit: "10" });
      const matches = results.filter((song) => song.previewUrl && songKey(song.trackName) === songKey(name) && isBy(song.artistName, artist));
      const match = matches.find(({ trackName }) => plain(trackName) === plain(name)) ?? matches[0];
      if (match) keep(id, match);
      else extras[id] = { ...extras[id], tried: now };
    })
  );
};

export default async function places(res) {
  const [charts, saved] = await Promise.all([Promise.all(Object.entries(PLACES).map(fetchPlace)), cache.get("place-songs")]);
  const shown = charts.filter(([, chart]) => chart);
  if (shown.length === 0) return res.status(502).json({ error: "Failed to fetch data" });

  const songs = [...new Map(shown.flatMap(([, chart]) => chart.songs).map((song) => [song.id, song])).values()];
  const extras = Object.fromEntries(songs.map(({ id }) => [id, { ...known.get(id), ...saved?.[id] }]));
  await Promise.all([addCovers(songs, extras).catch(warn), addPreviews(songs, extras).catch(warn)]);
  await cache.set("place-songs", { ...saved, ...extras }, 30 * DAY);

  const isWhole = charts.every(([, , isFresh]) => isFresh) && songs.every(({ id }) => extras[id].image && (extras[id].preview || extras[id].tried));
  res.setHeader("Cache-Control", `public, max-age=1800, s-maxage=${isWhole ? 3 * 60 * 60 : 300}, stale-while-revalidate=86400`);
  return res.status(200).json({
    places: Object.fromEntries(
      shown.map(([place, { date, songs, hundredth }]) => [
        place,
        {
          date,
          hundredth, // The streams of number 100, to compare with
          songs: songs.map((song) => {
            const { image, url, preview, album } = extras[song.id];
            return { ...song, image, album, apple: url && { url, preview } };
          }),
        },
      ])
    ),
  });
}
