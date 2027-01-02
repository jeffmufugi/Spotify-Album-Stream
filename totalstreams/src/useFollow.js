import { useEffect, useRef } from "react";

const WAIT = 400; // So it isn't one song after another while they slide past

// The music comes along with a slider: while one of `songs` plays, another one that's picked takes over. The other way round,
// `onNext` hears when the player goes on to another of them by itself.
export default function useFollow({ song, songs, preview, onNext }) {
  const asked = useRef(null);
  const latest = useRef({});
  latest.current = { songs, preview, onNext };
  const url = song?.preview;
  useEffect(() => {
    const isOurs = () => latest.current.songs.some((one) => one.preview === latest.current.preview.url);
    if (!url || !isOurs() || latest.current.preview.url === url) return;
    const timer = setTimeout(() => {
      const { preview, songs } = latest.current;
      if (!isOurs() || preview.url === url) return;
      asked.current = url;
      preview.from(songs).toggle(url);
    }, WAIT);
    return () => clearTimeout(timer);
  }, [url]);

  const on = preview.url;
  useEffect(() => {
    if (!on || on === asked.current) return;
    asked.current = null;
    const next = latest.current.songs.find((one) => one.preview === on);
    if (next) latest.current.onNext?.(next);
  }, [on]);
}
