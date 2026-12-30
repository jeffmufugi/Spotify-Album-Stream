// What an account keeps, besides its name: { playlists, currentId, artists, shows }.
export const EMPTY = { playlists: [], currentId: null, artists: [], shows: [] };

export const tidy = (saved) => ({
  playlists: Array.isArray(saved?.playlists) ? saved.playlists.filter(({ id, songs }) => id && Array.isArray(songs)) : [],
  currentId: saved?.currentId ?? null,
  artists: Array.isArray(saved?.artists) ? saved.artists : [],
  shows: Array.isArray(saved?.shows) ? saved.shows : [],
});

// The first one's order, then what only the second one has.
const both = (first, second) => {
  const ids = new Set(first.map(({ id }) => id));
  return [...first, ...second.filter(({ id }) => !ids.has(id))];
};

// Two devices' libraries as one, keeping everything either has. `mine` wins where they differ.
export default function mergeLibrary(mine, theirs) {
  const other = new Map(theirs.playlists.map((playlist) => [playlist.id, playlist]));
  return {
    playlists: both(
      mine.playlists.map((playlist) => (other.has(playlist.id) ? { ...playlist, songs: both(playlist.songs, other.get(playlist.id).songs) } : playlist)),
      theirs.playlists
    ),
    currentId: mine.currentId ?? theirs.currentId,
    artists: both(mine.artists, theirs.artists),
    shows: both(mine.shows, theirs.shows),
  };
}
