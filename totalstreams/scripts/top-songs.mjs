// The new songs the US plays most on Spotify, from the latest day's chart at Kworb. When each came out, its album and its cover
// are on Spotify's own public pages, and previews come from Apple Music. Uses no RapidAPI requests.
import { addAppleSongs } from "./apple-songs.mjs";
import { songKey } from "../src/appleMusic.js";
import { readChart } from "../src/dailyChart.js";
import { steadyFetch } from "./steady.js";

const CHART = "https://kworb.net/spotify/country/us_daily.html";
const APPLE_CHART = "https://rss.marketingtools.apple.com/api/v2/us/music/most-played/100/songs.json";
const SIZE = 50;
const LEAST = 20;
const PER_ARTIST = 2; // So nobody takes over
const DAY = 24 * 60 * 60 * 1000;
const MAX_AGE = 365;
const AT_ONCE = 6;

const ask = async (url) => {
  const response = await steadyFetch(url, { headers: { "User-Agent": "music-stats-site/1.0" } });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
};
const orNothing = (run) => run.catch((error) => console.warn(error.message));

// When a song came out, from the page for its player.
export const readDate = (html) => Date.parse(html.match(/"releaseDate":\{"isoString":"([^"]+)"/)?.[1]) || null;
// Its album and cover, from the page's tags for link previews. The cover is the 300 pixel one, like the others.
export const readLook = (html) => ({
  albumId: html.match(/name="music:album" content="[^"]*\/album\/(\w{22})"/)?.[1],
  image: html.match(/property="og:image" content="([^"]+)"/)?.[1].replace("ab67616d0000b273", "ab67616d00001e02"),
});

// The chart's songs from the past year, in its order, a few per artist. `dateOf` looks a song up, a few at a time, and only until
// there are enough.
export const pickNew = async (songs, dateOf, now = Date.now()) => {
  const counts = {};
  const found = [];
  const waiting = songs.filter(({ days }) => days <= MAX_AGE); // Longer on the chart than that is older too
  while (waiting.length > 0 && found.length < SIZE) {
    const group = waiting.splice(0, AT_ONCE);
    const dates = await Promise.all(group.map(dateOf));
    group.forEach((song, index) => {
      const date = dates[index];
      if (!date || now - date > MAX_AGE * DAY || counts[song.artistId] >= PER_ARTIST || found.length === SIZE) return;
      counts[song.artistId] = (counts[song.artistId] ?? 0) + 1;
      found.push({ ...song, date });
    });
  }
  return found;
};

// Most are on Apple's own chart, so one request has all of their previews.
const addFromChart = async (songs) => {
  const { feed } = await (await ask(APPLE_CHART)).json();
  const isBy = (artistName, artist) => songKey(artistName).includes(songKey(artist));
  const ids = new Map(songs.flatMap(({ id, name, artist }) => {
    const entry = feed.results.find((one) => songKey(one.name) === songKey(name) && isBy(one.artistName, artist));
    return entry ? [[id, entry.id]] : [];
  }));
  if (ids.size === 0) return songs;
  const params = new URLSearchParams({ id: [...ids.values()].join(), entity: "song", country: "US" });
  const { results } = await (await ask(`https://itunes.apple.com/lookup?${params}`)).json();
  const tracks = new Map(results.filter(({ previewUrl }) => previewUrl).map((track) => [String(track.trackId), { url: track.trackViewUrl, preview: track.previewUrl }]));
  return songs.map((song) => ({ ...song, apple: tracks.get(ids.get(song.id)) }));
};

// `before` has songs from earlier charts, which needn't be looked up again. Each comes with `day`, its US streams that day.
// Those without a total yet get it from totals.mjs.
export const fetchTopSongs = async (before = []) => {
  const known = new Map(before.filter(Boolean).map((song) => [song.id, song]));
  const { date: on, songs: chart } = readChart(await (await ask(CHART)).text());
  if (!on || chart.length < 100) throw new Error(`Kworb's US chart has ${chart.length} songs`);
  const picked = await pickNew(chart, async ({ id }) =>
    known.get(id)?.date ?? orNothing(ask(`https://open.spotify.com/embed/track/${id}`).then((res) => res.text()).then(readDate)));

  const songs = [];
  while (picked.length > 0) {
    songs.push(...(await Promise.all(picked.splice(0, AT_ONCE).map(async ({ id, name, artist, artistId, artists, day, date }) => {
      const last = known.get(id);
      const look = last?.albumId && last.image ? last : await orNothing(ask(`https://open.spotify.com/track/${id}`).then((res) => res.text()).then(readLook));
      if (!look?.albumId || !look.image) return null;
      return { id, albumId: look.albumId, name, artist, artistId, artists, image: look.image, streams: last?.streams > (last?.day ?? 0) ? last.streams : undefined, day, on, date, apple: last?.apple };
    }))).filter(Boolean));
  }
  if (songs.length < LEAST) throw new Error(`Only ${songs.length} new songs on the US chart`);

  const silent = songs.filter(({ apple }) => !apple?.preview);
  const listed = (await orNothing(addFromChart(silent))) ?? silent;
  const heard = new Map(listed.filter(({ apple }) => apple).map(({ id, apple }) => [id, apple]));
  for (const { id, apple } of await addAppleSongs(listed.filter(({ apple }) => !apple))) if (apple) heard.set(id, apple);
  return songs.map((song) => ({ ...song, apple: song.apple?.preview ? song.apple : heard.get(song.id) }));
};
