import ShowList from "./ShowList";
import { useSavedShows } from "./savedShows";

// The concerts the visitor saved. A show stays until the day after.
export default function YourShows() {
  const shows = useSavedShows()
    .filter(({ at }) => new Date(at) > Date.now() - 24 * 60 * 60 * 1000)
    .sort((a, b) => new Date(a.at) - new Date(b.at));
  if (shows.length === 0) return <p className="yo-empty">Tap + on a show you&apos;re interested in, and it counts down here.</p>;
  return <div className="ap-tracks hp-songs tour"><ShowList shows={shows} /></div>;
}
