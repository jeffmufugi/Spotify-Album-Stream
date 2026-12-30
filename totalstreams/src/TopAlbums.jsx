import { Link } from "react-router-dom";
import ArtistLinks from "./ArtistLinks";

// "Starboy (Deluxe)" is just "Starboy" in a list.
const withoutEdition = (name) => name.replace(/\s*\([^)]*(deluxe|edition)[^)]*\)$/i, "");

// The most streamed albums, like the most streamed songs. Each row opens the album's page.
export default function TopAlbums({ albums }) {
  return (
    <section className="hp-section ap-tracks hp-songs">
      <h2>Most streamed albums:</h2>
      <p className="ap-hint">Spotify streams, all songs on the album added up</p>
      <ol style={{ "--rows": Math.ceil(albums.length / 2) }}>
        {albums.map((album, index) => (
          <li key={album.albumId} className="ap-track">
            <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>
            <div className="ap-row">
              <img src={album.image} alt="" width="40" height="40" loading="lazy" decoding="async" />
              <span className="ap-name">
                <Link to={`/album?id=${album.albumId}`} className="ap-open line">{withoutEdition(album.name)}</Link>
                <ArtistLinks name={album.artist} id={album.artistId} />
              </span>
              <span className="ap-streams">{album.streams.toLocaleString("en-US")}</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
