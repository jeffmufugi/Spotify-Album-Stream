import { useRef } from "react";
import { Link } from "react-router-dom";
import ArtistLinks from "./ArtistLinks";
import { pickBiggest } from "./biggestAlbum";

const BILLION = 1e9;

// Album covers in a sideways-scrolling row, or all at once with `grid`. `isLarge` is
// for the big headings on the visitor's page.
// `biggest` is the artist's most streamed album, which gets a glow in its cover's colors.
// An artist's own page has no use for links to itself, so it turns `linkArtists` off.
export default function AlbumRow({ title, albums, grid = false, isLarge = false, linkArtists = true, biggest = null }) {
  const row = useRef(null);
  const scroll = (direction) =>
    row.current.scrollBy({ left: direction * row.current.clientWidth * 0.8, behavior: "smooth" });

  const biggestId = pickBiggest(albums, biggest);

  // Passing the album along saves the album page a request.
  return (
    <section className="hp-section">
      <div className="hp-heading">
        {isLarge ? <h2 className="tour-title">{title}</h2> : <h2>{title}:</h2>}
        {!grid && (
          <div className="hp-arrows">
            <button type="button" aria-label={`Scroll ${title} back`} onClick={() => scroll(-1)}>←</button>
            <button type="button" aria-label={`Scroll ${title} forward`} onClick={() => scroll(1)}>→</button>
          </div>
        )}
      </div>
      <div className={`${grid ? "hp-grid" : "hp-row"} ${biggestId ? "has-aura" : ""}`} ref={row}>
        {albums.map((album) => (
          <div key={album.albumId} className="hp-card">
            {album.albumId === biggestId && <span className="hp-aura"><img src={album.image} alt="" loading="lazy" /></span>}
            <img src={album.image} alt="" width="300" height="300" loading="lazy" decoding="async" />
            <Link to={`/album?id=${album.albumId}`} state={album} className="hp-name ap-open"><span className="line">{album.name}</span></Link>
            <span className="hp-by">
              {linkArtists ? <ArtistLinks name={album.artist} id={album.artistId} /> : album.artist} · {album.year}
            </span>
            {album.albumId === biggestId && (
              <span className="hp-biggest">
                Biggest album
                {biggest.streams >= BILLION && <span className="ap-streams">{Math.floor(biggest.streams / BILLION)}B+ streams</span>}
              </span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
