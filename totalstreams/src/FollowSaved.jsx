import { toggleFollow } from "./yourArtists";

// For someone who follows nobody yet: the artists of their saved songs, in one go.
export default function FollowSaved({ artists }) {
  const ready = artists.filter(({ id, image }) => id && image);
  if (ready.length === 0) return null;
  return (
    <button type="button" className="yo-follow-all" onClick={() => ready.forEach(toggleFollow)}>
      follow the {ready.length === 1 ? "artist" : `${ready.length} artists`} from your saved songs
    </button>
  );
}
