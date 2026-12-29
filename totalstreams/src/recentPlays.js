import browserStore from "./browserStore";

// The previews the visitor played here, the last one first, each with how often: { ...song, plays, at }.
const MOST = 50;
const store = browserStore("recentPlays", [], Array.isArray);
export const useRecentPlays = store.use;
export const clearRecentPlays = () => store.set([]);

// Players only know a preview's address, so lists of songs introduce theirs first.
const known = new Map();
export const introduce = (songs) => songs.forEach((song) => song?.preview && known.set(song.preview, song));

export const rememberPlay = (url) => {
  const song = known.get(url);
  if (!song) return;
  const { id, name, artist, artistId, albumId, image, streams, apple, preview } = song;
  const before = store.get().find((play) => play.id === id);
  const play = { id, name, artist, artistId, albumId, image, streams, apple, preview, plays: (before?.plays ?? 0) + 1, at: Date.now() };
  store.set([play, ...store.get().filter((other) => other.id !== id)].slice(0, MOST));
};
