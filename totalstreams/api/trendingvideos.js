import { getCache } from "@vercel/functions";
import { TRENDING_LISTS } from "../src/newsTopics.js";
import { artistOf, isStill, keyOf, songOf } from "../src/youtube.js";
import { addArtists } from "./_artists.js";
import { fetchVideos } from "./_youtube.js";

// Vercel function behind /api/trendingvideos: this year's videos from YouTube's own music charts,
// the most viewed first. It needs no key.
const MAX_DAYS = 365; // Leaves out the classics, such as Christmas songs in December
const MOST = 20;
const PER_ARTIST = 2;
const KEEP = 14 * 24 * 60 * 60; // Seconds

// Each list's last good answer, for when YouTube refuses.
const fetchList = async (list) => {
  try {
    const videos = await fetchVideos(list);
    await getCache().set(`list-${list}`, videos, { ttl: KEEP }).catch((error) => console.error(`trendingvideos: ${error.message}`));
    return { videos, fresh: true };
  } catch (error) {
    console.error(`trendingvideos: ${error.message}`);
    return { videos: (await getCache().get(`list-${list}`).catch(() => null)) ?? [], fresh: false };
  }
};

export default async function handler(req, res) {
  if (Object.keys(req.query).length > 0) return res.status(400).json({ error: "No parameters expected" });

  const lists = await Promise.all(TRENDING_LISTS.map(fetchList));
  const songs = new Set();
  const artists = {};
  const videos = lists
    .flatMap(({ videos }) => videos)
    .filter(({ title, channel, published }) =>
      Date.now() - new Date(published) < MAX_DAYS * 86400000 && !channel.endsWith(" - Topic") && !isStill(title) && !/ - \(/.test(title))
    .sort((a, b) => b.views - a.views)
    .map((video) => ({ ...video, artist: artistOf(video), name: songOf(video.title) }))
    .filter(({ artist, name }) => {
      const lead = artist.toLowerCase().split(/,| & | x | feat/)[0];
      const song = `${lead} ${keyOf(name)}`;
      if (songs.has(song) || artists[lead] >= PER_ARTIST) return false;
      songs.add(song);
      artists[lead] = (artists[lead] ?? 0) + 1;
      return true;
    })
    .slice(0, MOST);
  if (videos.length === 0) return res.status(502).json({ error: "Failed to fetch videos" });

  const isFresh = lists.every(({ fresh }) => fresh);
  res.setHeader("Cache-Control", `public, max-age=1800, s-maxage=${isFresh ? 10800 : 900}, stale-while-revalidate=86400`);
  const linked = await addArtists(videos, "artists-trending");
  return res.status(200).json({
    videos: linked.map(({ id, title, name, artist, artists, published, views }) => ({ id, title, name, artist, artists, published, views })),
  });
}
