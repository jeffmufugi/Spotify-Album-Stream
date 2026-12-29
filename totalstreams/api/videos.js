import { getCache } from "@vercel/functions";
import { ARTISTS, BLOCKED_WORDS, CHART_COUNTRIES, GENRES, MUSIC_WORDS, SHOWS, VIDEO_ARTISTS } from "../src/newsTopics.js";
import starters from "./_videos.json" with { type: "json" };
import { matcher } from "../src/words.js";

// Vercel function behind /api/videos: the biggest new music videos on Apple Music, and the best
// recent ones from the channels in src/newsTopics.js. Neither needs a key.
const MAX_DAYS = 30;
const MAX_CHART_DAYS = 100; // Music videos stay on the charts for longer
const CHART_VIDEOS = 6;
const SLIDES = 7;
const findBlocked = matcher(BLOCKED_WORDS);
const findTopic = matcher([...ARTISTS, ...GENRES, ...MUSIC_WORDS, "rap", "freestyle", "cypher"]);
const findArtist = matcher([...ARTISTS, ...VIDEO_ARTISTS]);

const decode = (text) =>
  text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

// Drops what the card already says: "… | SWAY'S UNIVERSE", "… | Patreon Exclusive".
const plain = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const tidy = (title, show) => {
  const [first, ...rest] = title.split(/\s+\|\s+/);
  return [first, ...rest.filter((part) => ![plain(show), `${plain(show)}network`, "patreonexclusive"].includes(plain(part)))]
    .join(" | ").replace(/^The Breakfast Club (?=BEST OF|FULL SHOW)/i, "").replace(/^BEST OF\s*\(/, "Best of (");
};

// Vercel's store for each channel's last good list, for when YouTube refuses. It does so often there.
const KEEP = 14 * 24 * 60 * 60; // Seconds
const remember = (channel, videos) =>
  getCache().set(`videos-${channel}`, videos, { ttl: KEEP }).catch((error) => console.error(`videos: ${error.message}`));
const recall = (channel) => getCache().get(`videos-${channel}`).catch(() => null);

// The feeds fail quickly but more than half the time. Asking too often makes them fail more.
const fetchFeed = async (playlist, tries = 8) => {
  const response = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${playlist}`, {
    signal: AbortSignal.timeout(2500),
  }).catch(() => null);
  if (response?.ok) return response.text();
  if (tries === 1) throw new Error(`YouTube answered ${response?.status ?? "nothing"} for ${playlist}`);
  await new Promise((resolve) => setTimeout(resolve, 250));
  return fetchFeed(playlist, tries - 1);
};

// Views count for more the newer a video is, and videos about the music come first.
const scoreOf = ({ title, published, views }, { artistsOnly, allMusic }) => {
  const days = (Date.now() - new Date(published)) / 86400000;
  if (!(days < MAX_DAYS) || findBlocked(title).length > 0) return 0;
  if (artistsOnly && findArtist(title).length === 0) return 0;
  return ((views + 1) / (days + 2)) * (artistsOnly || allMusic || findTopic(title).length > 0 ? 5 : 1);
};

const parseFeed = (feed, name) =>
  feed
    .split("<entry>")
    .slice(1)
    .map((entry) => ({
      id: entry.match(/<yt:videoId>([\w-]{11})</)?.[1],
      title: tidy(decode(entry.match(/<title>(.*?)<\/title>/)?.[1] ?? ""), name),
      published: entry.match(/<published>(.*?)</)?.[1],
      views: Number(entry.match(/views="(\d+)"/)?.[1]) || 0,
      show: name,
    }))
    .filter(({ id, title }) => id && title);

const fetchShow = async ({ name, channel, count, artistsOnly, allMusic }) => {
  let videos;
  let fresh = true;
  try {
    videos = parseFeed(await fetchFeed(channel.replace(/^UC/, "UULF")), name); // The channel's videos without its Shorts
    await remember(channel, videos);
  } catch (error) {
    console.error(`videos: ${error.message}`);
    fresh = false;
    // The starter list only matters until YouTube has answered once; its videos age out like any other.
    videos = (await recall(channel)) ?? starters.filter(({ show }) => show === name);
  }
  const best = videos
    .map((video) => ({ ...video, score: scoreOf(video, { artistsOnly, allMusic }) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);
  // Different artists when a channel shows more than one.
  const picks = best.filter((video, index) => best.findIndex((other) => isSameArtist(other, video)) === index).slice(0, count);
  return { videos: picks, fresh };
};

const artistOf = ({ title }) => findArtist(title)[0];
const isSameArtist = (a, b) => a === b || (artistOf(a) !== undefined && artistOf(a) === artistOf(b));

// New music videos that chart in the most countries, one per artist, with Apple's own stills.
const fetchChart = async () => {
  const charts = await Promise.all(
    CHART_COUNTRIES.map(async (country) => {
      const url = `https://rss.marketingtools.apple.com/api/v2/${country}/music/most-played/25/music-videos.json`;
      const response = await fetch(url, { signal: AbortSignal.timeout(6000) }).catch(() => null);
      if (!response?.ok) console.error(`videos: Apple answered ${response?.status ?? "nothing"} for ${country}`);
      return response?.ok ? (await response.json()).feed.results : [];
    })
  );
  const found = new Map();
  for (const chart of charts) {
    chart.forEach((video, place) => {
      const points = (found.get(video.id)?.points ?? 0) + chart.length - place;
      found.set(video.id, { ...video, ...found.get(video.id), points }); // Keeps the first country's link, in English
    });
  }
  const lead = ({ artistName }) => artistName.split(/,| & /)[0];
  const ranked = [...found.values()]
    .filter(({ releaseDate }) => Date.now() - new Date(releaseDate) < MAX_CHART_DAYS * 86400000)
    .sort((a, b) => b.points - a.points);
  return ranked
    .filter((video, index) => ranked.findIndex((other) => lead(other) === lead(video)) === index)
    .slice(0, CHART_VIDEOS)
    .map(({ id, name, artistName, releaseDate, url, artworkUrl100 }) => ({
      id,
      source: "apple",
      title: name.includes(artistName) ? name : `${artistName}: ${name}`,
      published: releaseDate,
      show: "New music video",
      image: artworkUrl100.replace(/[^/]+$/, "1600x900mv.webp"),
      url,
    }));
};

// The two lists taking turns.
const alternate = (a, b) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter(Boolean);

export default async function handler(req, res) {
  if (Object.keys(req.query).length > 0) return res.status(400).json({ error: "No parameters expected" });

  const [chart, ...shows] = await Promise.all([fetchChart(), ...SHOWS.map(fetchShow)]);
  const picks = shows
    .flatMap(({ videos }) => videos)
    .sort((a, b) => b.score - a.score)
    .map(({ id, title, published, views, show }) => ({ id, source: "youtube", title, published, views, show }));
  const videos = alternate(chart, picks);
  if (videos.length === 0) return res.status(502).json({ error: "Failed to fetch videos" });

  // The slideshow has the biggest of both, with each channel and artist once.
  const firsts = picks.filter(
    (video, index) => picks.findIndex((other) => other.show === video.show || isSameArtist(other, video)) === index
  );
  const slides = alternate(chart.slice(0, 2), firsts.filter((video) => !chart.slice(0, 2).some((other) => isSameArtist(other, video))));

  // Ask again sooner when a channel's list is an old one.
  const isFresh = chart.length > 0 && shows.every(({ fresh }) => fresh);
  res.setHeader("Cache-Control", `public, max-age=600, s-maxage=${isFresh ? 3600 : 1800}, stale-while-revalidate=3600`);
  return res.status(200).json({ slides: slides.slice(0, SLIDES).map(({ id }) => id), videos });
}
