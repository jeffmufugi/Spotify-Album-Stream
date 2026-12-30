import { toggle, usePlayer } from "./player";

// The player as lists of songs use it: { url, isLoading, progress, toggle }, where `url` is the preview that's
// playing. `from(songs)` gives the same, but plays on through those songs.
export default function usePreview() {
  const { song, isPlaying, isLoading, progress } = usePlayer();
  const preview = { url: isPlaying ? song.preview : null, isLoading, progress };
  return { ...preview, toggle: (url) => toggle(url), from: (list) => ({ ...preview, toggle: (url) => toggle(url, list) }) };
}
