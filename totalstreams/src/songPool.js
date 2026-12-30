import { mix, topSongs, trending, trendingSongs } from "./charts.json";
import { introduce } from "./recentPlays";

// Songs the Discover page can play, in the shape playlists keep them.
export const toSong = (song) => ({ ...song, apple: song.apple?.url, preview: song.apple?.preview });
export const pool = [...new Map([...mix, ...topSongs, ...trendingSongs, ...trending.map(({ song }) => song)].map((song) => [song.id, toSong(song)])).values()].filter(
  ({ preview }) => preview
);
introduce(pool);
export const songByPreview = new Map(pool.map((song) => [song.preview, song]));

// A new order each visit, for Discover: only songs the visitor hasn't saved, by artists other than
// `theirs` (IDs) when there are enough. No artist plays twice in a row when there's another choice.
const FEWEST = 16;
export const makeMix = (playlists, theirs) => {
  const savedIds = new Set(playlists.flatMap(({ songs }) => songs).map(({ id }) => id));
  const fresh = pool.filter(({ id }) => !savedIds.has(id));
  const others = fresh.filter(({ artistId }) => !theirs.has(artistId));
  const waiting = [others, fresh, pool]
    .find((songs) => songs.length >= FEWEST)
    .map((song) => ({ ...song, reason: "Popular right now", place: Math.random() }))
    .sort((a, b) => a.place - b.place);

  const order = [];
  while (waiting.length > 0) {
    const next = waiting.findIndex(({ artist }) => artist !== order.at(-1)?.artist);
    order.push(...waiting.splice(Math.max(0, next), 1));
  }
  return order;
};
