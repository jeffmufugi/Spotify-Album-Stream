import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import FollowButton from "./FollowButton";
import { findSimilar } from "./similarArtists";

const SIZE = 6;

// Artists close to the ones the visitor follows, side by side, wider the closer they are. Following one
// brings in the next.
export default function CloseToYours({ followed }) {
  const key = followed.map(({ id }) => id).sort().join();
  const { data, isLoading } = useQuery({
    queryKey: ["similar", key],
    queryFn: () => findSimilar(followed, SIZE),
    staleTime: Infinity,
    placeholderData: (before) => before,
  });
  const ids = new Set(followed.map(({ id }) => id));
  const shown = (data ?? []).filter(({ id }) => !ids.has(id));
  if (isLoading) return <ul className="yo-strip" aria-busy="true">{Array.from({ length: SIZE }, (_, index) => <li key={index} style={{ "--wide": 1 }} />)}</ul>;
  if (shown.length === 0) return <p className="yo-empty">Follow a few more artists to see who else you&apos;d like.</p>;
  const most = shown[0].score;
  return (
    <ul className="yo-strip">
      {shown.map((artist) => (
        <li key={artist.id} style={{ "--wide": 1 + (0.9 * artist.score) / most }}>
          <img src={artist.image} alt="" loading="lazy" decoding="async" />
          <span className="yo-follow ap-links"><FollowButton artist={artist} /></span>
          <span className="yo-who">
            <Link to={`/artistinfo?id=${artist.id}`} className="ap-open">{artist.name}</Link>
          </span>
        </li>
      ))}
    </ul>
  );
}
