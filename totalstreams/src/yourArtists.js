import browserStore from "./browserStore";
import { dcShows, mix, newReleases, streamedAlbums, topAlbums, topSongs, tours, trending, trendingSongs } from "./charts.json";
import { artistsOf } from "./taste";

// The artists the visitor follows, the first one picked first: [{ id, name, image }].
export const followedArtists = browserStore("artists", [], Array.isArray);
export const useFollowed = followedArtists.use;
export const toggleFollow = ({ id, name, image }) => {
  const followed = followedArtists.get();
  followedArtists.set(followed.some((artist) => artist.id === id) ? followed.filter((artist) => artist.id !== id) : [...followed, { id, name, image }]);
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

// The artists of the visitor's saved songs, the ones with the most songs first: [{ id, name, image, count }].
export const savedArtists = (songs) =>
  artistsOf(songs).map((artist) => {
    const id = artist.id ?? idByName.get(artist.name);
    return { ...artist, id, image: photos.get(id) ?? songs.find((song) => song.artist === artist.name)?.image };
  });

// The artists they follow, with how many of their songs they saved, the most first.
export const withCounts = (followed, saved) =>
  followed
    .map((artist) => ({ ...artist, count: saved.find(({ id, name }) => id === artist.id || name === artist.name)?.count ?? 0 }))
    .sort((a, b) => b.count - a.count);

export const sameSize = (url) => url?.replace(/ab6761610000[0-9a-f]{4}/, "ab67616100005174"); // 320px
