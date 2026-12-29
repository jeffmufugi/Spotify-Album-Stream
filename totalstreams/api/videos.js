import { ARTISTS, BLOCKED_WORDS, GENRES, MUSIC_WORDS, SHOWS } from "../src/newsTopics.js";
import { matcher } from "../src/words.js";

// Vercel function behind /api/videos: one video from each channel in src/newsTopics.js.
// YouTube's public feeds need no key.
const MAX_DAYS = 30;
const findBlocked = matcher(BLOCKED_WORDS);
const findTopic = matcher([...ARTISTS, ...GENRES, ...MUSIC_WORDS, "rap", "freestyle", "cypher"]);

const decode = (text) =>
  text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

// Drops what the card already says: "… | SWAY'S UNIVERSE", "… | Patreon Exclusive".
const plain = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const tidy = (title, show) => {
  const [first, ...rest] = title.split(/\s+\|\s+/);
  return [first, ...rest.filter((part) => ![plain(show), "patreonexclusive"].includes(plain(part)))]
    .join(" | ").replace(/^The Breakfast Club (?=BEST OF|FULL SHOW)/i, "").replace(/^BEST OF\s*\(/, "Best of (");
};

// The feeds fail quickly but more than half the time, so keep asking.
const fetchFeed = async (playlist, tries = 24) => {
  const response = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${playlist}`, {
    signal: AbortSignal.timeout(2500),
  }).catch(() => null);
  if (response?.ok) return response.text();
  if (tries === 1) throw new Error(`YouTube answered ${response?.status ?? "nothing"} for ${playlist}`);
  await new Promise((resolve) => setTimeout(resolve, 250));
  return fetchFeed(playlist, tries - 1);
};

// Views count for more the newer a video is, and videos about the music come first.
const scoreOf = ({ title, published, views }) => {
  const days = (Date.now() - new Date(published)) / 86400000;
  if (!(days < MAX_DAYS) || findBlocked(title).length > 0) return 0;
  return ((views + 1) / (days + 2)) * (findTopic(title).length > 0 ? 5 : 1);
};

const fetchShow = async ({ name, channel }) => {
  const feed = await fetchFeed(channel.replace(/^UC/, "UULF")); // The channel's videos without its Shorts
  const videos = feed
    .split("<entry>")
    .slice(1)
    .map((entry) => ({
      id: entry.match(/<yt:videoId>([\w-]{11})</)?.[1],
      title: tidy(decode(entry.match(/<title>(.*?)<\/title>/)?.[1] ?? ""), name),
      published: entry.match(/<published>(.*?)</)?.[1],
      views: Number(entry.match(/views="(\d+)"/)?.[1]) || 0,
      show: name,
    }))
    .filter(({ id, title }) => id && title)
    .map((video) => ({ ...video, score: scoreOf(video) }))
    .filter(({ score }) => score > 0);
  return videos.sort((a, b) => b.score - a.score)[0];
};

export default async function handler(req, res) {
  if (Object.keys(req.query).length > 0) return res.status(400).json({ error: "No parameters expected" });

  const shows = await Promise.allSettled(SHOWS.map(fetchShow));
  const failed = shows.filter(({ status }) => status === "rejected");
  failed.forEach(({ reason }) => console.error(`videos: ${reason.message}`));
  const videos = shows.map(({ value }) => value).filter(Boolean).sort((a, b) => b.score - a.score);
  if (videos.length === 0) return res.status(502).json({ error: "Failed to fetch videos" });

  // Keep an answer with a channel missing only briefly.
  res.setHeader("Cache-Control", `public, max-age=600, s-maxage=${failed.length ? 300 : 3600}, stale-while-revalidate=3600`);
  return res.status(200).json({ videos: videos.map(({ id, title, published, views, show }) => ({ id, title, published, views, show })) });
}
