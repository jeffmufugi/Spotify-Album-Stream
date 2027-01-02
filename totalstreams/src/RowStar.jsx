import { useState } from "react";
import RateLine, { RateSong } from "./RateLine";
import { hasReviews } from "./reviewStore";

// A small star in a row of a list. It opens into five, so a long list asks for no ratings until then. Takes an album, or a song
// to rate the album it's on.
export default function RowStar({ album, song }) {
  const [isOpen, setOpen] = useState(false);
  if (!hasReviews) return null;
  if (isOpen) return album ? <RateLine album={album} /> : <RateSong song={song} isWanted />;
  return (
    <button type="button" className="hp-icon rl-star" aria-label={album ? `Rate ${album.name}` : `Rate the album ${song.name} is on`} title={album ? "Rate it" : "Rate the album"} onClick={() => setOpen(true)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z" /></svg>
    </button>
  );
}
