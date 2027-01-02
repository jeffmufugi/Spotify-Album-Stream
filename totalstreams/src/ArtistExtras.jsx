import { Link } from "react-router-dom";
import "./ArtistExtras.css";

const TYPES = { ALBUM: "Album", SINGLE: "Single", EP: "EP", COMPILATION: "Compilation" };

// The artist's newest release.
export default function ArtistExtras({ latest }) {
  if (!latest) return null;
  return (
    <section className="ae">
      <h2>Latest release:</h2>
      <Link to={`/album?id=${latest.albumId}`} state={latest} className="ae-latest">
        <img src={latest.image} alt="" width="300" height="300" />
        <span>
          <span className="ae-name"><span className="line">{latest.name}</span></span>
          <span>{[TYPES[latest.type], latest.year].filter(Boolean).join(" · ")}</span>
        </span>
      </Link>
    </section>
  );
}
