import { getCache } from "@vercel/functions";
import { ARTISTS, ARTIST_CHANNELS, BLOCKED_WORDS, SHOWS, VIDEO_ARTISTS, VIDEO_RANKING } from "../src/newsTopics.js";
import starters from "./_videos.json" with { type: "json" };
import { matcher } from "../src/words.js";
import { isStill } from "../src/youtube.js";
import { getPlays, interestIn } from "./_interest.js";
import { fetchVideos, latestOf } from "./_youtube.js";

// Vercel function behind /api/videos: the newest and biggest videos from the shows and artists in
// src/newsTopics.js. It needs no key. The charts' music videos are on Discover, from api/musicvideos.js.
const MAX_DAYS = 14;
const OLDEST = 30; // Only when there aren't enough newer ones
const FEWEST = 12;
const MOST = 18;
const SLIDES = 7;
const DAY = 86400000;
const findBlocked = matcher(BLOCKED_WORDS);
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

const NOT_MUSIC = /^(relive|best of)\b|\b(fashion|styling|stylist)\b/i;
const daysOld = ({ published }) => (Date.now() - new Date(published)) / DAY;
const canShow = ({ title, published }, { artistsOnly }) =>
  daysOld({ published }) < OLDEST && findBlocked(title).length === 0 && !NOT_MUSIC.test(title) && !(artistsOnly && findArtist(title).length === 0);

// Who it's about, how much it's being watched (10,000 views is little, 10 million a lot) and how new it is.
const scoreOf = (video, plays) => {
  const watched = Math.min(1, Math.max(0, (Math.log10(video.views + 1) - 4) / 3));
  return (
    interestIn(`${video.show} ${video.title}`, plays) * VIDEO_RANKING.artist +
    watched * VIDEO_RANKING.watched +
    Math.max(0, 1 - daysOld(video) / MAX_DAYS) * VIDEO_RANKING.fresh
  );
};

// YouTube refuses when it's asked for everything at once. So each artist's list is saved, the ones
// missing or saved longest ago are asked for first, and the rest wait for the next visit.
const AT_ONCE = 12;
const STALE = 3 * 60 * 60 * 1000;
const NOT_A_VIDEO = /\b(making of|behind the scenes|footnotes|teaser|trailer|podcast|mixx?|full album|episode|ep\.? ?\d+|diar(y|ies)|snippet|preview|interview|recap|vlog|alternate|live|from the tour|afterparty)\b/i;
const fetchArtists = async () => {
  const lists = await Promise.all(
    ARTIST_CHANNELS.map(async ({ name, channel }) => {
      const saved = await recall(channel);
      return { name, channel, videos: saved?.videos ?? starters.filter(({ show }) => show === name), at: saved?.at ?? 0 };
    })
  );
  const isOld = ({ at }) => Date.now() - at > STALE;
  const waiting = lists.filter(isOld).sort((a, b) => a.at - b.at).slice(0, AT_ONCE);
  const work = async () => {
    while (waiting.length > 0) {
      const list = waiting.shift();
      try {
        const videos = await fetchVideos(latestOf(list.channel), 3);
        Object.assign(list, { videos, at: Date.now() });
        await remember(list.channel, { videos, at: list.at });
      } catch (error) {
        console.error(`videos, ${list.name}: ${error.message}`);
      }
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  const videos = lists.flatMap(({ name, videos }) => {
    const newest = videos
      .filter((video) => canShow(video, {}) && !isStill(video.title) && !NOT_A_VIDEO.test(video.title))
      .sort((a, b) => daysOld(a) - daysOld(b))[0];
    if (!newest) return [];
    // "SZA - Low (Official Video) ft. Travis Scott" is "SZA - Low ft. Travis Scott".
    const title = newest.title.replace(/\s*[([][^)\]]*\b(official|oficial|video)\b[^)\]]*[)\]]/gi, "").replace(/\s+/g, " ").trim();
    return [{ ...newest, title, show: name }];
  });
  return { videos, isComplete: !lists.some(isOld) };
};

const fetchShow = async ({ name, channel, count, artistsOnly }, plays) => {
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
    .filter((video) => canShow(video, { artistsOnly }))
    .map((video) => ({ ...video, score: scoreOf(video, plays) }))
    .sort((a, b) => b.score - a.score);
  // Different artists when a channel shows more than one.
  const picks = best.filter((video, index) => best.findIndex((other) => isSameArtist(other, video)) === index).slice(0, count);
  return { videos: picks, fresh };
};

const artistOf = ({ title, show }) => findArtist(title)[0] ?? findArtist(show)[0];
const isSameArtist = (a, b) => a === b || (artistOf(a) !== undefined && artistOf(a) === artistOf(b));

export default async function handler(req, res) {
  if (Object.keys(req.query).length > 0) return res.status(400).json({ error: "No parameters expected" });

  const plays = await getPlays();
  const [shows, artists] = await Promise.all([Promise.all(SHOWS.map((show) => fetchShow(show, plays))), fetchArtists()]);
  const ranked = [...shows.flatMap(({ videos }) => videos), ...artists.videos.map((video) => ({ ...video, score: scoreOf(video, plays) }))]
    .sort((a, b) => b.score - a.score)
    .filter((video, index, all) => all.findIndex(({ id }) => id === video.id) === index);
  const recent = ranked.filter((video) => daysOld(video) < MAX_DAYS);
  const older = ranked.filter((video) => daysOld(video) >= MAX_DAYS).slice(0, Math.max(0, FEWEST - recent.length));
  const videos = [...recent, ...older]
    .slice(0, MOST)
    .map(({ id, title, published, views, show }) => ({ id, source: "youtube", title, published, views, show }));
  if (videos.length === 0) return res.status(502).json({ error: "Failed to fetch videos" });

  // The slideshow has the biggest, with each channel and artist once.
  const slides = videos.filter(
    (video, index) => videos.findIndex((other) => other.show === video.show || isSameArtist(other, video)) === index
  );

  // Ask again sooner when a channel's list is an old one, or some artists are still waiting.
  const isFresh = shows.every(({ fresh }) => fresh);
  const seconds = !artists.isComplete ? 120 : isFresh ? 3600 : 1800;
  res.setHeader("Cache-Control", `public, max-age=600, s-maxage=${seconds}, stale-while-revalidate=3600`);
  return res.status(200).json({ slides: slides.slice(0, SLIDES).map(({ id }) => id), videos });
}
