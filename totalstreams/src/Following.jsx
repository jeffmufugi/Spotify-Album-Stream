import { useState } from "react";
import { Link } from "react-router-dom";
import ArtistPicker from "./ArtistPicker";
import { sameSize, toggleFollow, useFollowed } from "./yourArtists";

// The artists the visitor follows, and only those. Finding more opens the ones they don't follow yet.
export default function Following() {
  const followed = useFollowed();
  const [isFinding, setFinding] = useState(false);

  if (isFinding) {
    return (
      <>
        <ArtistPicker isFinding />
        <div className="yo-done">
          <button type="button" onClick={() => setFinding(false)}>done</button>
        </div>
      </>
    );
  }
  return (
    <div className="yo-picker">
      {followed.length === 0 && <p className="yo-empty">You don&apos;t follow anyone yet.</p>}
      <ul>
        {followed.map((artist) => (
          <li key={artist.id} className="yo-face">
            <Link to={`/artistinfo?id=${artist.id}`}>
              <img src={sameSize(artist.image)} alt="" width="320" height="320" loading="lazy" decoding="async" />
              <span>{artist.name}</span>
            </Link>
            <button type="button" aria-pressed="true" aria-label={`Unfollow ${artist.name}`} title="Unfollow" onClick={() => toggleFollow(artist)}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5" /></svg>
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="yo-find" onClick={() => setFinding(true)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>
            <span>Find artists</span>
          </button>
        </li>
      </ul>
    </div>
  );
}
