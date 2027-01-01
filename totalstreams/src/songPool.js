import { mix, topSongs, trending, trendingSongs } from "./charts.json";
import { BILLION } from "./milestones";
import { introduce } from "./recentPlays";

// Songs the Discover page can play, in the shape playlists keep them.
export const toSong = (song) => ({ ...song, apple: song.apple?.url, preview: song.apple?.preview });
export const pool = [...new Map([...mix, ...topSongs, ...trendingSongs, ...trending.map(({ song }) => song)].map((song) => [song.id, toSong(song)])).values()].filter(
  ({ preview }) => preview
);
introduce(pool);
export const songByPreview = new Map(pool.map((song) => [song.preview, song]));

// The songs so big that everyone knows them. They aren't a discovery.
export const isHit = ({ streams }) => streams >= BILLION;

// Christmas songs wait for December.
const isFestive = ({ name, album }) => /christmas|xmas|santa|grinch|jingle|reindeer|rudolph|snowman|navidad|let it snow|sleigh|mistletoe/i.test(`${name} ${album ?? ""}`);
export const inSeason = (song, now = new Date()) => now.getMonth() === 11 || !isFestive(song);

// A new order each visit, for Discover: only songs the visitor hasn't saved and that aren't among the biggest hits,
// by artists other than `theirs` (IDs) when there are enough. Those that aren't `isNew` were on before, and wait until
// there's nothing else. No artist plays twice in a row when there's another choice.
const FEWEST = 16;
export const makeMix = (playlists, theirs, isNew = () => true) => {
  const savedIds = new Set(playlists.flatMap(({ songs }) => songs).map(({ id }) => id));
  const lesser = pool.filter((song) => !isHit(song) && inSeason(song));
  const fresh = lesser.filter(({ id }) => !savedIds.has(id));
  const others = fresh.filter(({ artistId }) => !theirs.has(artistId));
  const waiting = [others.filter(isNew), fresh.filter(isNew), others, fresh, lesser, pool]
    .find((songs) => songs.length >= FEWEST)
    .map((song) => ({ ...song, reason: "Under a billion streams, for now", place: Math.random() }))
    .sort((a, b) => a.place - b.place);

  const order = [];
  while (waiting.length > 0) {
    const next = waiting.findIndex(({ artist }) => artist !== order.at(-1)?.artist);
    order.push(...waiting.splice(Math.max(0, next), 1));
  }
  return order;
};
