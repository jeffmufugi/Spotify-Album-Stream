import { useSyncExternalStore } from "react";

// The visitor's playlists, kept in their browser, so there's no account and no server.
// A song is { id, name, artist, artistId, albumId, image, streams, apple, preview }. Ones from Apple Music
// have `album`, its name, instead of `albumId`.
const KEY = "playlists";
const EMPTY = { playlists: [], currentId: null };
const listeners = new Set();

const read = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved?.playlists) ? saved : EMPTY;
  } catch {
    return EMPTY;
  }
};
let state = read();

const save = (next) => {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage is full or off: the playlists last until the page closes.
  }
  listeners.forEach((listener) => listener());
};

// Other open tabs.
window.addEventListener("storage", ({ key }) => {
  if (key !== KEY && key !== null) return;
  state = read();
  listeners.forEach((listener) => listener());
});

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const getPlaylists = () => state;
export const replacePlaylists = save;
export const onPlaylists = subscribe;
export const usePlaylists = () => useSyncExternalStore(subscribe, () => state);

const change = (id, update) =>
  save({ ...state, playlists: state.playlists.map((playlist) => (playlist.id === id ? { ...playlist, ...update(playlist) } : playlist)) });

export const hasSong = (playlist, songId) => playlist.songs.some(({ id }) => id === songId);

// The new playlist becomes the current one, which songs are added to.
export const createPlaylist = (songs = []) => {
  const names = new Set(state.playlists.map(({ name }) => name));
  let number = 1;
  while (names.has(`Playlist ${number}`)) number += 1;
  const playlist = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: `Playlist ${number}`, songs };
  save({ playlists: [...state.playlists, playlist], currentId: playlist.id });
  return playlist.id;
};

export const setCurrent = (id) => state.currentId !== id && save({ ...state, currentId: id });
export const renamePlaylist = (id, name) => change(id, () => ({ name }));
export const removeSong = (id, songId) => change(id, ({ songs }) => ({ songs: songs.filter((song) => song.id !== songId) }));

export const deletePlaylist = (id) => {
  const playlists = state.playlists.filter((playlist) => playlist.id !== id);
  save({ playlists, currentId: playlists.at(-1)?.id ?? null });
};

// Without an id, adds to the current playlist, and makes the first one when there are none.
export const addSong = (song, id = state.currentId) => {
  const playlist = state.playlists.find((playlist) => playlist.id === id) ?? state.playlists.at(-1);
  if (!playlist) return createPlaylist([song]);
  if (!hasSong(playlist, song.id)) change(playlist.id, ({ songs }) => ({ songs: [...songs, song] }));
  setCurrent(playlist.id);
  return playlist.id;
};

// Details that were still loading when the song was added.
export const updateSong = (songId, details) => {
  if (!state.playlists.some((playlist) => hasSong(playlist, songId))) return;
  save({
    ...state,
    playlists: state.playlists.map((playlist) => ({
      ...playlist,
      songs: playlist.songs.map((song) => (song.id === songId ? { ...song, ...details } : song)),
    })),
  });
};

// Saved counts go stale, so pages pass on the fresh ones they load anyway.
export const refreshCounts = (tracks) => {
  const fresh = new Map(tracks.map(({ id, streams }) => [id, streams]));
  const isStale = ({ id, streams }) => fresh.get(id) > 0 && fresh.get(id) !== streams;
  if (!state.playlists.some(({ songs }) => songs.some(isStale))) return;
  save({
    ...state,
    playlists: state.playlists.map((playlist) => ({
      ...playlist,
      songs: playlist.songs.map((song) => (isStale(song) ? { ...song, streams: fresh.get(song.id) } : song)),
    })),
  });
};
