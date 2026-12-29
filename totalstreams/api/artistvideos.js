import { getCache } from "@vercel/functions";
import { fetchVideos, latestOf, popularOf } from "./_youtube.js";

// Vercel function behind /api/artistvideos: the most viewed and newest videos on an artist's own
// YouTube channel. Wikidata knows which channel belongs to a Spotify artist. Neither needs a key.
const DAY = 24 * 60 * 60; // Seconds
const isId = (id) => typeof id === "string" && /^[A-Za-z0-9]{22}$/.test(id);

// Vercel's store, for when either refuses or is slow.
const recall = (key) => getCache().get(key).catch(() => null);
const remember = (key, value, ttl) =>
  getCache().set(key, value, { ttl }).catch((error) => console.error(`artistvideos: ${error.message}`));

const findChannel = async (id) => {
  const saved = await recall(`channel-${id}`);
  if (saved) return saved.channel;
  const query = `SELECT ?channel WHERE { ?artist wdt:P1902 "${id}"; wdt:P2397 ?channel. } LIMIT 1`;
  const response = await fetch(`https://query.wikidata.org/sparql?${new URLSearchParams({ query, format: "json" })}`, {
    headers: { "User-Agent": "music-stats-site/1.0" },
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`Wikidata answered ${response.status}`);
  const found = (await response.json()).results.bindings[0]?.channel.value;
  const channel = /^UC[\w-]{22}$/.test(found) ? found : null;
  await remember(`channel-${id}`, { channel }, (channel ? 60 : 7) * DAY);
  return channel;
};

export default async function handler(req, res) {
  const { id, ...others } = req.query;
  if (!isId(id) || Object.keys(others).length > 0) return res.status(400).json({ error: "Expected an artist id" });

  try {
    const channel = await findChannel(id);
    if (!channel) {
      res.setHeader("Cache-Control", `public, max-age=3600, s-maxage=${7 * DAY}`);
      return res.status(200).json({ top: [], latest: [] });
    }
    const [top, latest] = await Promise.all(
      [popularOf(channel), latestOf(channel)].map((list) =>
        fetchVideos(list, 5).catch((error) => {
          console.error(`artistvideos: ${error.message}`);
          return null;
        })
      )
    );
    const isFresh = Boolean(top && latest);
    const saved = isFresh ? null : await recall(`artistvideos-${id}`);
    const videos = { top: top ?? saved?.top ?? [], latest: latest ?? saved?.latest ?? [] };
    if (videos.top.length + videos.latest.length === 0) throw new Error(`No videos for ${channel}`);

    if (isFresh) await remember(`artistvideos-${id}`, videos, 30 * DAY);
    // Views only need to be about right. Ask again soon when a list was missing.
    res.setHeader("Cache-Control", `public, max-age=3600, s-maxage=${isFresh ? DAY : 900}, stale-while-revalidate=${7 * DAY}`);
    return res.status(200).json(videos);
  } catch (error) {
    console.error(`artistvideos: ${error.message}`);
    return res.status(502).json({ error: "Failed to fetch videos" });
  }
}
