import { useState } from "react";
import { Link } from "react-router-dom";
import Arrow from "./Arrow";
import { knownArtists, sameSize } from "./yourArtists";
import "./TheirVibe.css";

const FACES = 5;

// One slim line on Discover that opens the vibe page.
export default function VibeTeaser() {
  const [faces] = useState(() => [...knownArtists.slice(0, 40)].sort(() => Math.random() - 0.5).slice(0, FACES));
  return (
    <section className="td tv-teaser" aria-label="Read someone's vibe">
      <Link to="/vibe">
        <span className="td-pics" aria-hidden="true">{faces.map(({ id, image }) => <img key={id} src={sameSize(image)} alt="" loading="lazy" />)}</span>
        <span className="td-text">
          <span className="td-kind">Three artists is enough</span>
          <span className="td-ask">What&apos;s their vibe?</span>
        </span>
        <Arrow />
      </Link>
    </section>
  );
}
