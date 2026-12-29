import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import { BILLION, fetchArtist, toAlbums } from "./artist";
import useNear from "./useNear";
import AlbumRow from "./AlbumRow";
import ArtistExtras from "./ArtistExtras";
import Arrow from "./Arrow";
import FlipNumber from "./FlipNumber";
import MenuBar from "./Menu";
import sp from "./assets/sp.png";
import "./AlbumPage.css";
import "./Home.css";

export default function ArtistPage() {
  const artistId = new URLSearchParams(useLocation().search).get("id");
  const { data: artist, error } = useQuery({
    queryKey: ["artistOverview", artistId],
    queryFn: fetchArtist,
    enabled: !!artistId,
  });

  // The overview only includes the 10 newest albums. When there are more, ask for the full
  // list once the visitor scrolls to the end of those.
  const [end, nearEnd] = useNear(artistId);
  const { data: allAlbums } = useQuery({
    queryKey: ["artistAlbums", artistId],
    queryFn: async () => {
      const { data } = await getJson(`/api/artistalbums?id=${artistId}`);
      return toAlbums(data.artist.discography.albums, artist.name);
    },
    enabled: nearEnd && !!artist && artist.albumCount > artist.albums.length,
  });

  if (!artist) {
    const failed = !artistId || error;
    return (
      <div className="ap">
        <p className="ap-message" role={failed ? "alert" : "status"}>
          {!artistId ? "No artist selected." : error ? "Couldn't load this artist. Please try again later." : "Loading…"}
          {failed && <Link to="/search">Search for an artist</Link>}
        </p>
        <MenuBar />
      </div>
    );
  }

  const { name, monthlyListeners, image, topTracks } = artist;
  const albums = allAlbums?.length ? allAlbums : artist.albums;
  const albumById = new Map(albums.map((album) => [album.albumId, album]));

  return (
    <div className="ap hp">
      <main>
        <div className="ap-main">
          <div className="ap-info">
            <p className="ap-kind">
              <span className="txtx1 is-plain">Artist</span>
            </p>
            <h1 className={`ap-title ${name.length > 28 ? "is-medium" : ""}`}>{name}</h1>

            <section className="ap-total">
              <div>
                <h2>Monthly listeners:</h2>
                <p><FlipNumber value={monthlyListeners} /></p>
              </div>
              <a className="ap-spotify" href={`https://open.spotify.com/artist/${artistId}`} target="_blank" rel="noreferrer">
                <img src={sp} alt="Open on Spotify" />
              </a>
            </section>

            {topTracks.length > 0 && (
              <section className="ap-tracks is-airy">
                <h2>Top songs:</h2>
                <ol style={{ "--rows": Math.ceil(topTracks.length / 2) }} className={topTracks.length > 1 ? "" : "is-single"}>
                  {topTracks.map((track, index) => (
                    <li key={track.key}>
                      <Link to={`/album?id=${track.albumId}`} state={albumById.get(track.albumId)}>
                        <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>
                        <span className="ap-name">
                          {track.name}
                          {track.streams >= BILLION && (
                            <span className="ae-billion">{Math.floor(track.streams / BILLION)}B+</span>
                          )}
                        </span>
                        <span className="ap-streams"><FlipNumber value={track.streams} delay={index * 35} /></span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <ArtistExtras cities={artist.cities} latest={artist.latest} />

            <div className="ap-links">
              <Link to={`/vs?a=${artistId}`}>
                <span>{name} vs…</span>
                <Arrow />
              </Link>
              <Link to="/search">
                <span>find another artist</span>
                <Arrow />
              </Link>
            </div>
          </div>

          <div className="ap-cover">{image && <img src={image} alt={name} width="640" height="640" />}</div>
        </div>

        {albums.length > 0 && <AlbumRow title="Albums" albums={albums} grid />}
        <div ref={end} />
      </main>
      <footer className="ap-footer">
        Thank you for visiting. <br />
        © 2025 Mufugi LLC. All rights reserved.
      </footer>
      <MenuBar />
    </div>
  );
}
