import { Link } from "react-router-dom";
import { setCurrent } from "./playlistStore";

// One of the visitor's playlists, with up to four of its covers.
export default function PlaylistCard({ playlist: { id, name, songs } }) {
  const art = [...new Set(songs.map(({ image }) => image))];
  const tiles = art.length < 4 ? art.slice(0, 1) : art.slice(0, 4);
  return (
    <Link to="/playlists" className="hp-card" onClick={() => setCurrent(id)}>
      <span className={`hp-tiles ${tiles.length < 2 ? "is-single" : ""}`}>
        {tiles.map((image) => <img key={image} src={image} alt="" loading="lazy" decoding="async" />)}
      </span>
      <span className="hp-name"><span className="line">{name || "Untitled"}</span></span>
      <span className="hp-by">Playlist · {songs.length} {songs.length === 1 ? "song" : "songs"}</span>
    </Link>
  );
}
