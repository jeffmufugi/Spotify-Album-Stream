// The last albums the visitor opened, kept in their browser, for their own page.
const KEY = "recentAlbums";
const MOST = 12;

export const getRecentAlbums = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved.filter((album) => album?.albumId && album.name && album.image) : [];
  } catch {
    return [];
  }
};

export const rememberAlbum = (album) => {
  try {
    const others = getRecentAlbums().filter(({ albumId }) => albumId !== album.albumId);
    localStorage.setItem(KEY, JSON.stringify([album, ...others].slice(0, MOST)));
  } catch {
    // Storage is full or off
  }
};

export const clearRecentAlbums = () => localStorage.removeItem(KEY);
