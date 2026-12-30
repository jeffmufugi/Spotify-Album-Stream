import browserStore from "./browserStore";

// Concerts the visitor saved: { id, at, city, venue, url, artistId, artist, image }.
export const savedShows = browserStore("savedShows", [], Array.isArray);
export const useSavedShows = savedShows.use;

export const toShow = ({ id, at, city, venue, url }, { artistId, artist, image }) => ({
  id, at, city, venue, url: url ?? `https://open.spotify.com/concert/${id}`, artistId, artist, image,
});
export const toggleShow = (show) => {
  const shows = savedShows.get();
  savedShows.set(shows.some(({ id }) => id === show.id) ? shows.filter(({ id }) => id !== show.id) : [...shows, show]);
};
