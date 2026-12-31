// Picks the song whose story is told on Culture each day, from public/songstories.json, in its order. The app picks the same
// one (SongStory.swift). Changes at midnight where the visitor is.
const DAY = 24 * 60 * 60 * 1000;
const FIRST = Date.UTC(2026, 11, 31); // The day of the first one in the list

// Today's, then the ones from the days before.
export const pickSongs = (stories, count, now = new Date()) => {
  const day = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - FIRST) / DAY);
  const { length } = stories;
  return Array.from({ length: Math.min(count, length) }, (_, before) => stories[(((day - before) % length) + length) % length]);
};
