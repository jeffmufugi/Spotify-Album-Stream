import { useCallback, useEffect, useRef, useState } from "react";
import { rememberPlay } from "./recentPlays";

// Plays one 30-second preview at a time. `resetKey` stops it when the page moves to another album.
// `onEnded` is told which preview played to its end, for playing the next one.
export default function usePreview(resetKey, onEnded) {
  const audio = useRef(null);
  const whenEnded = useRef(onEnded);
  useEffect(() => {
    whenEnded.current = onEnded;
  });
  const [state, setState] = useState({ url: null, isLoading: false, progress: 0 });

  const stop = useCallback(() => {
    audio.current?.pause();
    setState({ url: null, isLoading: false, progress: 0 });
  }, []);

  useEffect(() => {
    const player = new Audio();
    audio.current = player;
    const started = () => {
      setState((now) => ({ ...now, isLoading: false }));
      if (player.dataset.isNew) rememberPlay(player.dataset.url); // Not again after a pause to load
      delete player.dataset.isNew;
    };
    const moved = () => {
      const progress = player.duration ? player.currentTime / player.duration : 0;
      setState((now) => (now.url === player.dataset.url ? { ...now, progress } : now));
    };
    // Also stops when they leave for another tab, such as Spotify or Apple Music.
    const left = () => document.hidden && stop();
    player.addEventListener("playing", started);
    player.addEventListener("timeupdate", moved);
    const ended = () => {
      stop();
      whenEnded.current?.(player.dataset.url);
    };
    player.addEventListener("ended", ended);
    document.addEventListener("visibilitychange", left);
    return () => {
      player.pause();
      player.removeEventListener("playing", started);
      player.removeEventListener("timeupdate", moved);
      player.removeEventListener("ended", ended);
      document.removeEventListener("visibilitychange", left);
      stop();
    };
  }, [resetKey, stop]);

  const toggle = (url) => {
    if (state.url === url) return stop();
    const player = audio.current;
    player.src = url;
    player.dataset.url = url;
    player.dataset.isNew = "yes";
    setState({ url, isLoading: true, progress: 0 });
    player.play().catch((error) => {
      // Starting another song interrupts this one, which is fine.
      if (error.name !== "AbortError" && player.dataset.url === url) stop();
    });
  };

  return { ...state, toggle };
}
