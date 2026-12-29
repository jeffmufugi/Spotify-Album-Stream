import { BILLION } from "./artist";

// Every saved song once, the newest first.
export const savedSongs = (playlists) => [
  ...new Map(playlists.flatMap(({ songs }) => songs).reverse().map((song) => [song.id, song])).values(),
];

// Their artists, the ones with the most saved songs first: [{ name, id, count }].
export const artistsOf = (songs) => {
  const artists = new Map();
  for (const { artist, artistId } of songs) {
    if (!artist) continue;
    const before = artists.get(artist);
    artists.set(artist, { name: artist, id: before?.id ?? artistId, count: (before?.count ?? 0) + 1 });
  }
  return [...artists.values()].sort((a, b) => b.count - a.count);
};

// How big the song in the middle of their list is says how mainstream they are.
export const LEVELS = [
  { from: BILLION, name: "Hitmaker" },
  { from: 300e6, name: "Mainstream" },
  { from: 50e6, name: "In the know" },
  { from: 0, name: "Underground" },
];
export const FEWEST_SONGS = 3; // Less than this doesn't say much
export const levelOf = (songs) => {
  const counts = songs.map(({ streams }) => streams).filter(Boolean).sort((a, b) => a - b);
  if (counts.length < FEWEST_SONGS) return null;
  const middle = counts[Math.floor(counts.length / 2)];
  return { ...LEVELS.find(({ from }) => middle >= from), middle };
};

// How much of two lists is the same, from 0 to 1, whatever their lengths.
const overlap = (mine, theirs) => {
  const both = theirs.filter((item) => mine.has(item)).length;
  return both === 0 ? 0 : both / Math.sqrt(mine.size * theirs.length);
};

// Artists count for more than songs. The square root spreads the scores out, as even close friends
// share a small part of what they save.
export const matchOf = (mine, friend) => {
  const songs = overlap(new Set(mine.map(({ id }) => id)), friend.songs.map(({ id }) => id));
  const artists = overlap(new Set(artistsOf(mine).map(({ name }) => name)), friend.artists);
  return Math.round(100 * Math.sqrt(0.7 * artists + 0.3 * songs));
};
