import { Link } from "react-router-dom";
import FollowButton from "./FollowButton";
import { PLACES } from "./useSuggested";

// In letters, with capitals counting for more as they're wider.
const longestWord = (name) => Math.max(...name.split(/[ -]/).map((word) => word.length + 0.3 * (word.match(/\p{Lu}/gu)?.length ?? 0)));

// The suggested artists (see useSuggested.js) side by side, wider the closer they are.
export default function CloseToYours({ suggested: { shown, isLoading, canShuffle, skip } }) {
  if (isLoading) return <ul className="yo-strip" aria-busy="true">{Array.from({ length: PLACES }, (_, index) => <li key={index} style={{ "--wide": 1 }} />)}</ul>;
  if (shown.length === 0) return <p className="yo-empty">Follow a few more artists to see who else you&apos;d like.</p>;
  const most = Math.max(...shown.map(({ score }) => score));
  return (
    <ul className="yo-strip">
      {shown.map((artist, place) => (
        <li key={place} style={{ "--wide": 1 + (0.5 * artist.score) / most, "--i": place }}>
          <div key={artist.id} className="yo-suggested">
            <img src={artist.image} alt="" decoding="async" />
            <span className="yo-follow ap-links"><FollowButton artist={artist} /></span>
            {canShuffle && (
              <button type="button" className="yo-skip" aria-label={`Show someone other than ${artist.name}`} title="Show someone else" onClick={() => skip(artist.id)}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
              </button>
            )}
            <span className="yo-who" style={{ "--letters": longestWord(artist.name) }}>
              <Link to={`/artistinfo?id=${artist.id}`} className="ap-open">{artist.name}</Link>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
