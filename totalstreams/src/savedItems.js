import browserStore from "./browserStore";

// Videos, stories, podcasts and albums kept for later, the last one saved first. Songs go to playlists
// (see playlistStore.js). Each keeps enough to be shown and opened after it has left the page it was on.
const FIELDS = {
  video: ["id", "source", "url", "title", "image", "show", "published", "views"],
  story: ["id", "url", "title", "description", "image", "photo", "site", "published"],
  podcast: ["id", "source", "url", "title", "image", "show", "published", "minutes", "video"],
  album: ["albumId", "name", "image", "type", "date", "precision", "year", "artist", "artistId"],
};
const MOST = 300;

export const savedItems = browserStore("savedItems", [], (saved) => Array.isArray(saved) && saved.every((item) => item?.key && FIELDS[item.kind]));
export const useSavedItems = savedItems.use;

export const keyFor = (kind, item) => `${kind}:${item.albumId ?? item.id}`;
export const toggleSaved = (kind, item) => {
  const key = keyFor(kind, item);
  const items = savedItems.get();
  if (items.some((saved) => saved.key === key)) return savedItems.set(items.filter((saved) => saved.key !== key));
  const kept = Object.fromEntries(FIELDS[kind].filter((field) => item[field] != null).map((field) => [field, item[field]]));
  savedItems.set([{ ...kept, key, kind }, ...items].slice(0, MOST));
};
