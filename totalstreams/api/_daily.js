import { getCache } from "@vercel/functions";
import charts from "../src/charts.json" with { type: "json" };
import { isClose } from "../src/milestones.js";
import ownDaily from "./_ownDaily.js";

// How many streams each trending album and song got on its latest day, from Kworb's lists of artists' Spotify
// streams, which are free to use. The highest album that isn't there yet has its own daily check. Part of [route].js, as /api/daily.
const AT_ONCE = 5;
const SONGS = 20; // Further down, the chart has its own day
const DEADLINE = 8000;
const KEEP = 3 * 24 * 60 * 60; // Seconds, for when Kworb can't be reached
const UPDATED = /Last updated: (\d{4})\/(\d\d)\/(\d\d)/;
const ROW = /open\.spotify\.com\/(?:album|track)\/(\w{22})"[^>]*>((?:(?!<\/a>).)*)<\/a>.*?<\/td>\s*<td>([\d,]*)<\/td>\s*<td>([\d,]*)<\/td>/g;

const toNumber = (text) => Number(text.replaceAll(",", "")) || 0;
export const decode = (text) => text.replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const same = (a, b) => decode(a).trim().toLowerCase() === b.trim().toLowerCase();

export const readList = (html) => {
  const [, ...day] = html.match(UPDATED) ?? [];
  return {
    updated: day.length ? day.join("-") : null,
    rows: [...html.matchAll(ROW)].map(([, id, name, total, daily]) => ({ id, name, total: toNumber(total), daily: toNumber(daily) })),
  };
};

// The item's row, or another edition's with the very same name. Totals only grow, so that's the one closest
// above the total from the chart, or else the closest.
export const findDaily = ({ rows, updated }, { id, name, streams }) => {
  const counted = rows.filter(({ daily }) => daily > 0);
  const far = ({ total }) => (total >= streams ? total - streams : 1e12 + streams - total);
  const row = counted.find((row) => row.id === id) ?? counted.filter((row) => same(row.name, name)).sort((a, b) => far(a) - far(b))[0];
  return row && updated ? { streams: row.daily, updated } : null;
};

const fetchList = async (path, signal) => {
  try {
    const response = await fetch(`https://kworb.net/spotify/artist/${path}.html`, { headers: { "User-Agent": "music-stats-site/1.0" }, signal });
    if (!response.ok) throw new Error(`Kworb answered ${response.status}`);
    return readList(await response.text());
  } catch (error) {
    console.error(`daily: ${path}: ${error.message}`);
    return null;
  }
};

export default async function daily(res) {
  // The trending songs, and older ones about to pass a big number, for Discover's countdown.
  const songs = [...new Map([...charts.trendingSongs.slice(0, SONGS), ...[...charts.mix, ...charts.topSongs].filter(isClose)].map((song) => [song.id, song])).values()];
  const wanted = [
    ...charts.trending.map(({ albumId, name, streams, artistId }) => ({ path: `${artistId}_albums`, id: albumId, name, streams, artistId })),
    ...songs.map(({ id, name, streams, artistId }) => ({ path: `${artistId}_songs`, id, name, streams, artistId })),
  ].filter(({ artistId }) => artistId);
  const paths = [...new Set(wanted.map(({ path }) => path))];
  const signal = AbortSignal.timeout(DEADLINE);
  const lists = {};
  const waiting = [...paths];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (waiting.length > 0) {
        const path = waiting.shift();
        lists[path] = await fetchList(path, signal);
      }
    })
  );

  const isWhole = paths.every((path) => lists[path]);
  const before = isWhole ? null : await getCache().get("daily").catch(() => null);
  const items = {};
  for (const item of wanted) {
    const found = lists[item.path] ? findDaily(lists[item.path], item) : before?.[item.id];
    if (found) items[item.id] = found;
  }
  const unlisted = charts.trending.find(({ albumId, artistId }) => !items[albumId] && (!artistId || lists[`${artistId}_albums`]));
  if (unlisted) {
    const own = await ownDaily(unlisted.albumId);
    if (own) items[unlisted.albumId] = own;
  }
  if (Object.keys(items).length === 0) return res.status(502).json({ error: "Failed to fetch data" });
  await getCache().set("daily", items, { ttl: KEEP }).catch(() => {});
  res.setHeader("Cache-Control", `public, max-age=3600, s-maxage=${isWhole ? 10800 : 900}, stale-while-revalidate=10800`);
  return res.status(200).json({ items });
}
