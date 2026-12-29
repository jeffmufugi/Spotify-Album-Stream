import { useRef } from "react";
import { Link } from "react-router-dom";
import ArtistLinks from "./ArtistLinks";

// Album covers in a sideways-scrolling row, or all at once with `grid`. Other cards can go first.
// An artist's own page has no use for links to itself, so it turns `linkArtists` off.
export default function AlbumRow({ title, albums, grid = false, linkArtists = true, children }) {
  const row = useRef(null);
  const scroll = (direction) =>
    row.current.scrollBy({ left: direction * row.current.clientWidth * 0.8, behavior: "smooth" });

  // Passing the album along saves the album page a request.
  return (
    <section className="hp-section">
      <div className="hp-heading">
        <h2>{title}:</h2>
        {!grid && (
          <div className="hp-arrows">
            <button type="button" aria-label={`Scroll ${title} back`} onClick={() => scroll(-1)}>←</button>
            <button type="button" aria-label={`Scroll ${title} forward`} onClick={() => scroll(1)}>→</button>
          </div>
        )}
      </div>
      <div className={grid ? "hp-grid" : "hp-row"} ref={row}>
        {children}
        {albums.map((album) => (
          <div key={album.albumId} className="hp-card">
            <img src={album.image} alt="" width="300" height="300" loading="lazy" decoding="async" />
            <Link to={`/album?id=${album.albumId}`} state={album} className="hp-name ap-open"><span className="line">{album.name}</span></Link>
            <span className="hp-by">
              {linkArtists ? <ArtistLinks name={album.artist} id={album.artistId} /> : album.artist} · {album.year}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
