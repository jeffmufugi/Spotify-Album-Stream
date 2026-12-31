import { useEffect, useState } from "react";
import ArtistLinks from "./ArtistLinks";
import { guestsOf } from "./songNames";
import "./SongArtists.css";

const STAY = 3200; // How long each name shows

// Who a song is by. With guests on it, the names take turns, fading from one to the next. They all lie on top of
// each other, so the room they take stays the same. Pointing at one keeps it there to be clicked.
export default function SongArtists({ song }) {
  const guests = guestsOf(song.name, song.artist);
  const [turn, setTurn] = useState(0);
  const [isHeld, setHeld] = useState(false);
  const [isStill] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const count = guests.length + 1;
  useEffect(() => {
    if (count === 1 || isHeld || isStill) return undefined;
    const timer = setInterval(() => setTurn((last) => (last + 1) % count), STAY);
    return () => clearInterval(timer);
  }, [count, isHeld, isStill]);

  const everyone = [{ name: song.artist, id: song.artistId }, ...guests.map((name) => ({ name }))];
  if (count === 1 || isStill) return <ArtistLinks artists={everyone} />;
  return (
    <span className="sa" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      {everyone.map((artist, index) => (
        <span key={artist.name} className={index === turn ? "is-on" : undefined}>
          {index > 0 && "feat. "}
          <ArtistLinks artists={[artist]} />
        </span>
      ))}
    </span>
  );
}
