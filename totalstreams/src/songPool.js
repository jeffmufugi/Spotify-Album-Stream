import { mix, topSongs, trending, trendingSongs } from "./charts.json";
import { getRecentAlbums } from "./recentAlbums";
import { introduce } from "./recentPlays";

// Songs the Discover page can play, in the shape playlists keep them.
export const toSong = (song) => ({ ...song, apple: song.apple?.url, preview: song.apple?.preview });
const pool = [...new Map([...mix, ...topSongs, ...trendingSongs, ...trending.map(({ song }) => song)].map((song) => [song.id, toSong(song)])).values()].filter(
  ({ preview }) => preview
);
introduce(pool);
export const songByPreview = new Map(pool.map((song) => [song.preview, song]));

// A new order each visit. Songs by artists they saved or opened come up more, songs they already
// saved don't, and no artist plays twice in a row when there's another choice.
export const makeMix = (playlists) => {
  const saved = playlists.flatMap(({ songs }) => songs);
  const savedIds = new Set(saved.map(({ id }) => id));
  const savedArtists = new Set(saved.map(({ artist }) => artist));
  const openedArtists = new Set(getRecentAlbums().map(({ artist }) => artist));

  const fresh = pool.filter(({ id }) => !savedIds.has(id));
  const waiting = (fresh.length > 0 ? fresh : pool)
    .map((song) => {
      const reason = savedArtists.has(song.artist)
        ? `Because you saved ${song.artist}`
        : openedArtists.has(song.artist)
          ? `Because you looked up ${song.artist}`
          : "Popular right now";
      return { ...song, reason, place: Math.random() - (reason === "Popular right now" ? 0 : 0.5) };
    })
    .sort((a, b) => a.place - b.place);

  const order = [];
  while (waiting.length > 0) {
    const next = waiting.findIndex(({ artist }) => artist !== order.at(-1)?.artist);
    order.push(...waiting.splice(Math.max(0, next), 1));
  }
  return order;
};
