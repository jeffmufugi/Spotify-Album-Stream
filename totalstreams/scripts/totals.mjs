// Brings the songs' and albums' total streams up to date from Kworb's lists of artists' Spotify streams. Uses no RapidAPI requests.
import { decode, readList } from "../api/_daily.js";
import { steadyFetch } from "./steady.js";

const AT_ONCE = 5;
const MOST_GROWTH = 1.05; // A same-named row further above the last total is another version

// An item's latest total, from its own row, or else from another edition's with the very same name. Totals only grow.
export const freshTotal = (rows, { id, name, streams }) => {
  const row =
    rows.find((row) => row.id === id) ??
    rows.find((row) => decode(row.name).toLowerCase() === name.toLowerCase() && row.total >= streams && row.total < streams * MOST_GROWTH);
  return Math.max(streams, row?.total ?? 0);
};

export const freshTotals = async ({ trendingSongs, topSongs, streamedAlbums }) => {
  const pageOf = ({ artistId, id }) => `${artistId}_${id ? "songs" : "albums"}`;
  const all = [...trendingSongs, ...topSongs, ...streamedAlbums].filter(({ artistId }) => artistId);
  const waiting = [...new Set(all.map(pageOf))];
  const pages = {};
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (waiting.length > 0) {
        const page = waiting.shift();
        try {
          const response = await steadyFetch(`https://kworb.net/spotify/artist/${page}.html`, { headers: { "User-Agent": "music-stats-site/1.0" } });
          if (!response.ok) throw new Error(`Kworb answered ${response.status}`);
          pages[page] = readList(await response.text()).rows;
        } catch (error) {
          console.warn(`Kept the last totals. ${page}: ${error.message}`);
        }
      }
    })
  );
  const refresh = (list) =>
    list
      .map((item) => ({ ...item, streams: freshTotal(pages[pageOf(item)] ?? [], { ...item, id: item.id ?? item.albumId }) }))
      .sort((a, b) => b.streams - a.streams);
  return { trendingSongs: refresh(trendingSongs), topSongs: refresh(topSongs), streamedAlbums: refresh(streamedAlbums) };
};
