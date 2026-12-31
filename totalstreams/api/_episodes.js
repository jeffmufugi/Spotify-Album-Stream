import { getCache } from "@vercel/functions";
import { PODCAST_VIDEOS } from "../src/newsTopics.js";
import { simple } from "../src/words.js";
import { fetchVideos, latestOf, popularOf } from "./_youtube.js";

// Finds podcast episodes on their show's own YouTube channel, for api/podcasts.js. It needs no key.
const DAY = 24 * 60 * 60 * 1000;
const NEAR = 4 * DAY; // A video comes out within days of its episode
const MOST_KEPT = 60;

// Old episodes put out again. Their videos, if any, are long gone from the lists.
const isRerun = (title) => /^(#?throwback|revisiting|replay|best of full|introducing|qls classic)\b/i.test(title);
const SMALL = new Set("a an and at ep episode for from full her his in interview is it of on part podcast show the their to what why with".split(" "));
const wordsOf = (text, show) => {
  const own = new Set(simple(show).match(/[a-z0-9]+/g));
  const words = simple(text).match(/[a-z0-9]+/g) ?? [];
  return [...new Set(words.filter((word) => word.length > 1 && !SMALL.has(word) && !own.has(word)))];
};

// How much an episode's and a video's titles have in common, or 0 when that's too little. Channels also put
// out clips, whose titles are about one moment, so both have to be mostly about the same thing.
export const likeness = (episode, video) => {
  const apart = Math.abs(new Date(video.published) - new Date(episode.published));
  if (isRerun(episode.title) || apart > NEAR) return 0;
  // "Episode 527 w/ Monie Love" is "Monie Love Tells All: … only on Drink Champs!"
  const guest = simple(episode.title).match(/\bw\/\s*(.+)$/)?.[1];
  if (guest) return [guest, simple(episode.show)].every((name) => simple(video.title).includes(name)) ? 1 : 0;
  const [ours, theirs] = [wordsOf(episode.title, episode.show), wordsOf(video.title, episode.show)];
  const shared = ours.filter((word) => theirs.includes(word)).length;
  if (shared < 2) return 0;
  const [a, b] = [shared / ours.length, shared / theirs.length];
  // On the same day, a little less will do.
  const [least, both] = apart < 1.5 * DAY ? [0.25, 0.85] : [0.35, 1];
  return Math.min(a, b) >= least && a + b >= both ? a + b : 0;
};
const findVideo = (episode, videos) =>
  videos.map((video) => ({ video, like: likeness(episode, video) })).filter(({ like }) => like > 0).sort((x, y) => y.like - x.like)[0]?.video;

// The lists are short and YouTube often refuses, so what's been seen is kept.
const recall = (channel) => getCache().get(`episodes-${channel}`).catch(() => null);
const remember = (channel, videos) =>
  getCache().set(`episodes-${channel}`, videos, { ttl: 60 * 24 * 60 * 60 }).catch((error) => console.error(`episodes: ${error.message}`));
const videosOf = async (channel) => {
  const [saved, ...lists] = await Promise.all([
    recall(channel),
    ...[latestOf, popularOf].map((list) => fetchVideos(list(channel), 4).catch((error) => console.error(`episodes: ${error.message}`))),
  ]);
  const found = lists.flatMap((list) => list ?? []);
  const all = [...new Map([...(saved ?? []), ...found].map(({ id, title, published }) => [id, { id, title, published }])).values()]
    .sort((x, y) => new Date(y.published) - new Date(x.published))
    .slice(0, MOST_KEPT);
  if (found.length > 0) await remember(channel, all);
  return all;
};

// Without the show's name, which the pop-up already says: "John Legend | The Questlove Show".
const tidy = (title, show) =>
  title.split(/\s+\|\s+/).map((part) => (simple(part).startsWith(`${simple(show)} `) ? part.slice(show.length).trim() : part)).filter((part) => simple(part) !== simple(show)).join(" | ").replace(/^BEST OF\s*\(/, "Best of (") || title;

// `episodes` are one show's, newest first. The answer is for the newest: { site, id, title, published }, with
// `isOther` when it's an earlier episode.
export const videoFor = async (showId, episodes) => {
  const { youtube, spotify } = PODCAST_VIDEOS[showId] ?? {};
  if (spotify) return { site: "Spotify", id: spotify, isOther: true }; // Its player has the show's newest one
  if (!youtube) return undefined;
  const videos = await videosOf(youtube);
  for (const episode of episodes) {
    const video = findVideo(episode, videos);
    if (video) return { site: "YouTube", ...video, title: tidy(video.title, episode.show), ...(episode !== episodes[0] && { isOther: true }) };
  }
  return undefined;
};
