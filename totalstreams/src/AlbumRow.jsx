import { useRef } from "react";
import { Link } from "react-router-dom";

// Album covers in a sideways-scrolling row, or all at once with `grid`.
export default function AlbumRow({ title, albums, grid = false }) {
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
        {albums.map((album) => (
          <Link key={album.albumId} to={`/album?id=${album.albumId}`} state={album} className="hp-card">
            <img src={album.image} alt="" width="300" height="300" loading="lazy" decoding="async" />
            <span className="hp-name">{album.name}</span>
            <span className="hp-by">
              {album.artist} · {album.year}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
