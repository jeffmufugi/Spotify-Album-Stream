import { mix, moreAlbums, topSongs, trending, trendingSongs } from "./charts.json";
import { introduce } from "./recentPlays";

// Songs the Discover page can play, in the shape playlists keep them.
export const toSong = (song) => ({ ...song, apple: song.apple?.url, preview: song.apple?.preview });
export const pool = [...new Map([...mix, ...topSongs, ...trendingSongs, ...trending.map(({ song }) => song)].map((song) => [song.id, toSong(song)])).values()].filter(
  ({ preview }) => preview
);
// The songs of the albums further down. They play from Discover's top, but aren't picked for anyone.
const more = moreAlbums.map(({ song }) => toSong(song));
introduce([...pool, ...more]);
export const songByPreview = new Map([...more, ...pool].map((song) => [song.preview, song]));
