import { Link } from "react-router-dom";
import FlipNumber from "./FlipNumber";
import "./ArtistExtras.css";

const TYPES = { ALBUM: "Album", SINGLE: "Single", EP: "EP", COMPILATION: "Compilation" };

// Where the artist has the most listeners, beside their newest release.
export default function ArtistExtras({ cities, latest }) {
  if (!cities.length && !latest) return null;
  const most = Math.max(...cities.map((city) => city.listeners));

  return (
    <section className="ae">
      {cities.length > 0 && (
        <div>
          <h2>Most listeners in:</h2>
          <ol>
            {cities.map((city, index) => (
              <li key={`${city.name} ${city.country}`} style={{ "--share": city.listeners / most }}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <span className="ae-city">{city.name}</span>
                <span className="ap-streams">
                  <FlipNumber value={city.listeners} delay={index * 35} />
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {latest && (
        <div>
          <h2>Latest release:</h2>
          <Link to={`/album?id=${latest.albumId}`} state={latest} className="ae-latest">
            <img src={latest.image} alt="" width="300" height="300" />
            <span>
              <span className="ae-name"><span className="line">{latest.name}</span></span>
              <span>{[TYPES[latest.type], latest.year].filter(Boolean).join(" · ")}</span>
            </span>
          </Link>
        </div>
      )}
    </section>
  );
}
