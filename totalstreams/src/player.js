import { useSyncExternalStore } from "react";
import { introduced, rememberPlay } from "./recentPlays";

// The site's one music player. It plays a 30-second preview at a time and keeps its song while the visitor
// moves between pages, paused or not, until they close it.
const EMPTY = { song: null, queue: [], isPlaying: false, isLoading: false, progress: 0 };
let state = EMPTY;
const listeners = new Set();
const change = (more) => {
  state = { ...state, ...more };
  listeners.forEach((listener) => listener());
};

let audio = null;
const getAudio = () => {
  if (audio) return audio;
  audio = new Audio();
  audio.addEventListener("playing", () => {
    change({ isLoading: false });
    if (audio.dataset.isNew) rememberPlay(state.song.preview); // Not again after a pause
    delete audio.dataset.isNew;
  });
  audio.addEventListener("timeupdate", () => state.song && change({ progress: audio.duration ? audio.currentTime / audio.duration : 0 }));
  audio.addEventListener("ended", () => {
    const next = state.queue[placeOf(state.song) + 1];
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
const start = (song) => {
  const player = getAudio();
  player.src = song.preview;
  player.dataset.isNew = "yes";
  change({ song, progress: 0 });
  run();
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
  const queue = list.filter(({ preview }) => preview);
  change({ queue: queue.some(({ preview }) => preview === url) ? queue : [song] });
  if (state.song?.preview !== url) return start(song);
  if (state.isPlaying) pause();
  else run();
};
export const resume = () => state.song && run();

// To the next song or the one before, around the ends.
export const skip = (by) => {
  const { queue, song } = state;
  start(queue[(placeOf(song) + by + queue.length) % queue.length]);
};
export const close = () => {
  audio?.pause();
  change(EMPTY);
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const usePlayer = () => useSyncExternalStore(subscribe, () => state);
