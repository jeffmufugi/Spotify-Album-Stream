import { useCallback, useEffect, useRef, useState } from "react";

// Plays one 30-second preview at a time. `resetKey` stops it when the page moves to another album.
export default function usePreview(resetKey) {
  const audio = useRef(null);
  const [state, setState] = useState({ url: null, isLoading: false, progress: 0 });

  const stop = useCallback(() => {
    audio.current?.pause();
    setState({ url: null, isLoading: false, progress: 0 });
  }, []);

  useEffect(() => {
    const player = new Audio();
    audio.current = player;
    const started = () => setState((now) => ({ ...now, isLoading: false }));
    const moved = () => {
      const progress = player.duration ? player.currentTime / player.duration : 0;
      setState((now) => (now.url === player.dataset.url ? { ...now, progress } : now));
    };
    // Also stops when they leave for another tab, such as Spotify or Apple Music.
    const left = () => document.hidden && stop();
    player.addEventListener("playing", started);
    player.addEventListener("timeupdate", moved);
    player.addEventListener("ended", stop);
    document.addEventListener("visibilitychange", left);
    return () => {
      player.pause();
      player.removeEventListener("playing", started);
      player.removeEventListener("timeupdate", moved);
      player.removeEventListener("ended", stop);
      document.removeEventListener("visibilitychange", left);
      stop();
    };
  }, [resetKey, stop]);

  const toggle = (url) => {
    if (state.url === url) return stop();
    const player = audio.current;
    player.src = url;
    player.dataset.url = url;
    setState({ url, isLoading: true, progress: 0 });
    player.play().catch((error) => {
      // Starting another song interrupts this one, which is fine.
      if (error.name !== "AbortError" && player.dataset.url === url) stop();
    });
  };

  return { ...state, toggle };
}
