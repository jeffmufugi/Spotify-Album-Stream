import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import FollowButton from "./FollowButton";
import { restArtist, useResting } from "./restingArtists";
import { findSimilar } from "./similarArtists";

const SIZE = 6;
const POOL = 60; // To swap in from

// Artists close to the ones the visitor follows, side by side, wider the closer they are. Following one, or
// waving it away, brings the next into its place while the others stay put.
export default function CloseToYours({ followed }) {
  const key = followed.map(({ id }) => id).sort().join();
  const { data, isLoading } = useQuery({
    queryKey: ["similar", key],
    queryFn: () => findSimilar(followed, POOL),
    staleTime: Infinity,
    placeholderData: (before) => before,
  });
  const resting = useResting();
  const places = useRef([]); // The IDs on show, in order

  const ids = new Set(followed.map(({ id }) => id));
  const all = new Map((data ?? []).filter(({ id }) => !ids.has(id)).map((artist) => [artist.id, artist]));
  // Those waved away come last, the longest ago first, for when there's nobody else left.
  const order = [...all.keys()].sort((a, b) => (resting[a] ?? 0) - (resting[b] ?? 0));
  const kept = new Set(places.current.filter((id) => all.has(id) && !resting[id]));
  const next = order.filter((id) => !kept.has(id));
  places.current = Array.from({ length: Math.min(SIZE, all.size) }, (_, place) => (kept.has(places.current[place]) ? places.current[place] : next.shift()));
  const shown = places.current.map((id) => all.get(id)).filter(Boolean);

  const upNext = all.get(next[0])?.image;
  useEffect(() => {
    if (upNext) new Image().src = upNext; // So it's there right away
  }, [upNext]);

  if (isLoading) return <ul className="yo-strip" aria-busy="true">{Array.from({ length: SIZE }, (_, index) => <li key={index} style={{ "--wide": 1 }} />)}</ul>;
  if (shown.length === 0) return <p className="yo-empty">Follow a few more artists to see who else you&apos;d like.</p>;
  const most = Math.max(...shown.map(({ score }) => score));
  return (
    <ul className="yo-strip">
      {shown.map((artist, place) => (
        <li key={place} style={{ "--wide": 1 + (0.5 * artist.score) / most }}>
          <div key={artist.id} className="yo-suggested">
            <img src={artist.image} alt="" decoding="async" />
            <span className="yo-follow ap-links"><FollowButton artist={artist} /></span>
            <button type="button" className="yo-skip" aria-label={`Show someone other than ${artist.name}`} title="Show someone else" onClick={() => restArtist(artist.id)}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
            </button>
            <span className="yo-who">
              <Link to={`/artistinfo?id=${artist.id}`} className="ap-open">{artist.name}</Link>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
