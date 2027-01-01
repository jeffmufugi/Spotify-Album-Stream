import { useSyncExternalStore } from "react";
import { introduced, rememberPlay } from "./recentPlays";

// The site's one music player. It plays a 30-second preview at a time and keeps its song while the visitor
// moves between pages, paused or not, until they close it.
const EMPTY = { song: null, queue: [], isPlaying: false, isLoading: false, progress: 0, length: 0 };
const VOLUME = "volume";
const savedVolume = () => {
  try {
    const saved = Number(localStorage.getItem(VOLUME) ?? 1);
    return saved >= 0 && saved <= 1 ? saved : 1;
  } catch {
    return 1;
  }
};
// How they like to listen stays the same from song to song: `repeat` is "off", "all" or "one".
// `secret` is the preview that plays without saying what it is (see Mix.jsx).
let state = { ...EMPTY, secret: null, isShuffled: false, repeat: "off", volume: savedVolume(), isMuted: false };
let order = []; // The queue before shuffling
const listeners = new Set();
const change = (more) => {
  state = { ...state, ...more };
  listeners.forEach((listener) => listener());
};

let audio = null;
const getAudio = () => {
  if (audio) return audio;
  audio = new Audio();
  audio.volume = state.volume;
  audio.muted = state.isMuted;
  audio.addEventListener("loadedmetadata", () => change({ length: audio.duration }));
  addKeys();
  audio.addEventListener("playing", () => {
    change({ isLoading: false });
    if (audio.dataset.isNew) rememberPlay(state.song.preview); // Not again after a pause
    delete audio.dataset.isNew;
  });
  audio.addEventListener("timeupdate", () => state.song && change({ progress: audio.duration ? audio.currentTime / audio.duration : 0 }));
  audio.addEventListener("ended", () => {
    if (state.repeat === "one") return start(state.song);
    const next = state.queue[placeOf(state.song) + 1] ?? (state.repeat === "all" ? state.queue[0] : null);
    if (next) return start(next);
    audio.currentTime = 0;
    change({ isPlaying: false, progress: 0 });
  });
  // Another tab, such as Spotify or Apple Music, may play something.
  document.addEventListener("visibilitychange", () => document.hidden && pause());
  return audio;
};
const placeOf = (song) => state.queue.findIndex(({ preview }) => preview === song?.preview);

const run = () => {
  const { preview } = state.song;
  change({ isPlaying: true, isLoading: true });
  getAudio()
    .play()
    .catch((error) => {
      // Starting another song interrupts this one, which is fine.
      if (error.name !== "AbortError" && state.song?.preview === preview) change({ isPlaying: false, isLoading: false });
    });
};
// The computer's media keys, headphones and phones' lock screens.
const addKeys = () => {
  const keys = { play: () => resume(), pause: () => pause(), previoustrack: () => skip(-1), nexttrack: () => skip(1), seekto: ({ seekTime }) => state.length && seek(seekTime / state.length) };
  for (const [key, action] of Object.entries(keys)) {
    try {
      navigator.mediaSession?.setActionHandler(key, action);
    } catch {
      // This browser doesn't have that key
    }
  }
};
const introduceTo = (song) => {
  if (!("mediaSession" in navigator && "MediaMetadata" in window)) return;
  const shown = state.secret === song.preview ? { name: "Who is this?" } : song;
  navigator.mediaSession.metadata = new MediaMetadata({ title: shown.name, artist: shown.artist ?? "", artwork: shown.image ? [{ src: shown.image }] : [] });
};
const start = (song) => {
  const player = getAudio();
  introduceTo(song);
  player.src = song.preview;
  player.dataset.isNew = "yes";
  change({ song, progress: 0 });
  run();
};

// The player doesn't say what this preview is until another one, or none, is the secret.
export const keepSecret = (preview) => {
  if (state.secret === preview) return;
  change({ secret: preview });
  if (state.song) introduceTo(state.song);
};

export const pause = () => {
  if (!state.isPlaying) return;
  audio.pause();
  change({ isPlaying: false, isLoading: false });
};

// Plays a preview, or pauses or resumes it when it's the current one. The songs in `list` follow it.
export const toggle = (url, list = []) => {
  const song = introduced(url) ?? list.find(({ preview }) => preview === url);
  if (!song) return;
  const playable = list.filter(({ preview }) => preview);
  const next = playable.some(({ preview }) => preview === url) ? playable : [song];
  const isSame = next.length === order.length && next.every(({ preview }, index) => preview === order[index].preview);
  order = next;
  if (!isSame || state.queue.length === 0) change({ queue: state.isShuffled ? mixUp(song) : next });
  if (state.song?.preview !== url) return start(song);
  if (state.isPlaying) pause();
  else run();
};
export const resume = () => state.song && run();

// The rest of the queue in a random order, after the song that's on.
const mixUp = (song) => {
  const rest = order.filter(({ preview }) => preview !== song?.preview);
  for (let last = rest.length - 1; last > 0; last -= 1) {
    const other = Math.floor(Math.random() * (last + 1));
    [rest[last], rest[other]] = [rest[other], rest[last]];
  }
  return song ? [song, ...rest] : rest;
};
export const shuffle = () => change({ isShuffled: !state.isShuffled, queue: state.isShuffled ? order : mixUp(state.song) });
const REPEATS = { off: "all", all: "one", one: "off" };
export const repeat = () => change({ repeat: REPEATS[state.repeat] });
export const seek = (part) => {
  if (!audio?.duration) return;
  audio.currentTime = Math.min(part, 0.995) * audio.duration;
  change({ progress: part });
};
export const setVolume = (volume) => {
  getAudio().volume = volume;
  audio.muted = false;
  change({ volume, isMuted: false });
  try {
    localStorage.setItem(VOLUME, volume);
  } catch {
    // Storage is off
  }
};
export const mute = () => {
  if (state.volume === 0) return setVolume(1);
  getAudio().muted = !state.isMuted;
  change({ isMuted: !state.isMuted });
};
export const playFromQueue = (song) => start(song);

const RESTART = 3; // Seconds in, going back starts the song over first
// To the next song or the one before, around the ends.
export const skip = (by) => {
  const { queue, song } = state;
  if (by < 0 && audio?.currentTime > RESTART) return start(song);
  start(queue[(placeOf(song) + by + queue.length) % queue.length]);
};
export const close = () => {
  audio?.pause();
  order = [];
  change(EMPTY);
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const usePlayer = () => useSyncExternalStore(subscribe, () => state);
