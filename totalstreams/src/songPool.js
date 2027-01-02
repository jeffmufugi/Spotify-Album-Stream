import { mix, topSongs, trending, trendingSongs } from "./charts.json";
import { introduce } from "./recentPlays";

// Songs the Discover page can play, in the shape playlists keep them.
export const toSong = (song) => ({ ...song, apple: song.apple?.url, preview: song.apple?.preview });
export const pool = [...new Map([...mix, ...topSongs, ...trendingSongs, ...trending.map(({ song }) => song)].map((song) => [song.id, toSong(song)])).values()].filter(
  ({ preview }) => preview
);
introduce(pool);
export const songByPreview = new Map(pool.map((song) => [song.preview, song]));
