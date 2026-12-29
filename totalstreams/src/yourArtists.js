import browserStore from "./browserStore";
import { dcShows, mix, newReleases, streamedAlbums, topAlbums, topSongs, tours, trending, trendingSongs } from "./charts.json";
import { artistsOf } from "./taste";

// The artists the visitor follows, the first one picked first: [{ id, name, image }].
const store = browserStore("artists", [], Array.isArray);
export const useFollowed = store.use;
export const toggleFollow = ({ id, name, image }) => {
  const followed = store.get();
  store.set(followed.some((artist) => artist.id === id) ? followed.filter((artist) => artist.id !== id) : [...followed, { id, name, image }]);
};

// Everyone the site has a photo of, the most streamed first, then the biggest names on tour.
const streams = new Map();
for (const { artistId, streams: count } of [...topSongs, ...streamedAlbums, ...trendingSongs, ...trending, ...mix, ...topAlbums]) {
  if (artistId) streams.set(artistId, Math.max(streams.get(artistId) ?? 0, count ?? 1));
}
const fameOf = ({ artistId, total = 0, pages = 0 }) => (streams.get(artistId) ?? 0) * 1000 + total + pages;
export const knownArtists = [...new Map([...dcShows, ...tours].map((entry) => [entry.artistId, entry])).values()]
  .filter(({ image }) => image)
  .sort((a, b) => fameOf(b) - fameOf(a))
  .map(({ artistId, artist, image }) => ({ id: artistId, name: artist, image }));
// For songs saved before their artist's ID was kept with them.
const idByName = new Map([...dcShows, ...tours, ...mix, ...newReleases, ...topAlbums, ...topSongs, ...trending, ...trendingSongs].map(({ artist, artistId }) => [artist, artistId]));
const photos = new Map(knownArtists.map(({ id, image }) => [id, image]));

// The artists the page is about: those with the most saved songs, then the others they follow.
// [{ id, name, image, count }], where `image` is a cover when there's no photo.
export const yourArtists = (followed, songs) => {
  const saved = artistsOf(songs)
    .map((artist) => ({ ...artist, id: artist.id ?? idByName.get(artist.name) ?? followed.find(({ name }) => name === artist.name)?.id }))
    .map((artist) => ({
    ...artist,
    image:
      photos.get(artist.id) ??
      followed.find(({ id }) => id === artist.id)?.image ??
      songs.find((song) => song.artist === artist.name)?.image,
  }));
  const ids = new Set(saved.map(({ id }) => id));
  return [...saved, ...followed.filter(({ id }) => !ids.has(id)).map((artist) => ({ ...artist, count: 0 }))];
};
