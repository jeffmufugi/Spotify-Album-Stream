import browserStore from "./browserStore";
import { countPlay } from "./count";

// The previews the visitor played here, the last one first, each with how often: { ...song, plays, at }.
const MOST = 50;
export const recentPlays = browserStore("recentPlays", [], Array.isArray);
export const useRecentPlays = recentPlays.use;
export const clearRecentPlays = () => recentPlays.set([]);

// Players only know a preview's address, so lists of songs introduce theirs first.
const known = new Map();
export const introduce = (songs) => songs.forEach((song) => song?.preview && known.set(song.preview, song));
export const introduced = (url) => known.get(url);

export const rememberPlay = (url) => {
  const song = known.get(url);
  if (!song) return;
  countPlay(song);
  const { id, name, artist, artistId, albumId, album, image, streams, apple, preview } = song;
  const before = recentPlays.get().find((play) => play.id === id);
  const play = { id, name, artist, artistId, albumId, album, image, streams, apple, preview, plays: (before?.plays ?? 0) + 1, at: Date.now() };
  recentPlays.set([play, ...recentPlays.get().filter((other) => other.id !== id)].slice(0, MOST));
};
