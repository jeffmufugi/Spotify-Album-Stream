import { getCache } from "@vercel/functions";
import { ARTISTS, BLOCKED_WORDS, GENRES, MUSIC_WORDS, SHOWS, VIDEO_ARTISTS } from "../src/newsTopics.js";
import starters from "./_videos.json" with { type: "json" };
import { matcher } from "../src/words.js";
import { fetchVideos, latestOf } from "./_youtube.js";

// Vercel function behind /api/videos: the best recent videos from the channels in src/newsTopics.js.
// It needs no key. Music videos are on Discover, from api/musicvideos.js.
const MAX_DAYS = 30;
const SLIDES = 7;
const findBlocked = matcher(BLOCKED_WORDS);
const findTopic = matcher([...ARTISTS, ...GENRES, ...MUSIC_WORDS, "rap", "freestyle", "cypher"]);
const findArtist = matcher([...ARTISTS, ...VIDEO_ARTISTS]);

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

// Views count for more the newer a video is, and videos about the music come first.
const scoreOf = ({ title, published, views }, { artistsOnly, allMusic }) => {
  const days = (Date.now() - new Date(published)) / 86400000;
  if (!(days < MAX_DAYS) || findBlocked(title).length > 0) return 0;
  if (artistsOnly && findArtist(title).length === 0) return 0;
  return ((views + 1) / (days + 2)) * (artistsOnly || allMusic || findTopic(title).length > 0 ? 5 : 1);
};

const fetchShow = async ({ name, channel, count, artistsOnly, allMusic }) => {
  let videos;
  let fresh = true;
  try {
    videos = (await fetchVideos(latestOf(channel))).map((video) => ({ ...video, title: tidy(video.title, name), show: name }));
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

export default async function handler(req, res) {
  if (Object.keys(req.query).length > 0) return res.status(400).json({ error: "No parameters expected" });

  const shows = await Promise.all(SHOWS.map(fetchShow));
  const videos = shows
    .flatMap(({ videos }) => videos)
    .sort((a, b) => b.score - a.score)
    .map(({ id, title, published, views, show }) => ({ id, source: "youtube", title, published, views, show }));
  if (videos.length === 0) return res.status(502).json({ error: "Failed to fetch videos" });

  // The slideshow has the biggest, with each channel and artist once.
  const slides = videos.filter(
    (video, index) => videos.findIndex((other) => other.show === video.show || isSameArtist(other, video)) === index
  );

  // Ask again sooner when a channel's list is an old one.
  const isFresh = shows.every(({ fresh }) => fresh);
  res.setHeader("Cache-Control", `public, max-age=600, s-maxage=${isFresh ? 3600 : 1800}, stale-while-revalidate=3600`);
  return res.status(200).json({ slides: slides.slice(0, SLIDES).map(({ id }) => id), videos });
}
