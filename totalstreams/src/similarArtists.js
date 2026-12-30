import { getJson } from "./api";
import { mix, streamedAlbums, topAlbums, topSongs, trending, trendingSongs } from "./charts.json";

// Artists close to the ones the visitor follows, but not among them: [{ id, name, image, score, like, isFamiliar }],
// the closest first. `like` are the followed artists they're closest to. An artist that's close to several
// of them beats one that's close to only one. `isFamiliar` ones are in the charts here, or close to about everyone.
const MOST_ARTISTS = 20;
const EVERYWHERE = 5; // On this many lists
const inCharts = new Set([topAlbums, topSongs, trending, trendingSongs, streamedAlbums, mix].flat().map(({ artistId }) => artistId));
const PER_ARTIST = 2; // So one followed artist doesn't fill the list

export const listFor = async (id, { artists, similar }) => {
  if (similar[id]) return similar[id].map((other) => ({ id: other, name: artists[other][0], image: `https://i.scdn.co/image/${artists[other][1]}` }));
  return (await getJson(`/api/similar?id=${id}`)).artists;
};

export const findSimilar = async (followed, size) => {
  const saved = (await import("./similar.json")).default;
  const known = followed.slice(0, MOST_ARTISTS);
  const lists = await Promise.all(known.map(({ id }) => listFor(id, saved).catch(() => [])));
  const skip = new Set(followed.map(({ id }) => id));
  const names = new Set(followed.map(({ name }) => name.toLowerCase()));

  const listings = new Map(); // How many lists each artist is on
  for (const id of Object.values(saved.similar).flat()) listings.set(id, (listings.get(id) ?? 0) + 1);

  const found = new Map();
  lists.forEach((list, index) =>
    list.forEach((artist, place) => {
      if (skip.has(artist.id) || names.has(artist.name.toLowerCase())) return;
      const entry = found.get(artist.id) ?? { ...artist, score: 0, like: [] };
      const points = 1 / (place + 5);
      entry.score += points;
      entry.like.push({ name: known[index].name, points });
      found.set(artist.id, entry);
    })
  );
  const ranked = [...found.values()]
    .sort((a, b) => b.score - a.score)
    .map(({ like, ...artist }) => ({ ...artist, isFamiliar: inCharts.has(artist.id) || listings.get(artist.id) >= EVERYWHERE, like: like.sort((a, b) => b.points - a.points).map(({ name }) => name) }));

  const counts = new Map();
  const isSpread = ({ like: [first] }) => {
    counts.set(first, (counts.get(first) ?? 0) + 1);
    return counts.get(first) <= PER_ARTIST;
  };
  const spread = ranked.filter(isSpread);
  return [...spread, ...ranked.filter((artist) => !spread.includes(artist))].slice(0, size);
};
