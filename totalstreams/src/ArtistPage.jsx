import { useCallback, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getJson, tinyPhoto } from "./api";
import { fetchArtist, photosFor, toAlbums } from "./artist";
import useArtColors from "./useArtColors";
import useNear from "./useNear";
import usePreview from "./usePreview";
import AlbumRow from "./AlbumRow";
import ArtistExtras from "./ArtistExtras";
import ArtistSongs from "./ArtistSongs";
import ArtistVideos from "./ArtistVideos";
import Arrow from "./Arrow";
import FlipNumber from "./FlipNumber";
import ListenBubble from "./ListenBubble";
import MenuBar from "./Menu";
import { toggleFollow, useFollowed } from "./yourArtists";
import TourDates from "./TourDates";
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

  const isFollowed = useFollowed().some(({ id }) => id === artistId);
  const colors = useArtColors(tinyPhoto(artist?.image));
  const preview = usePreview(artistId);
  const [listening, setListening] = useState(null); // what the bubble is for
  const stopListening = useCallback(() => setListening(null), []);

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
              <ArtistSongs
                key={artistId}
                title="Top songs:"
                artist={name}
                artistId={artistId}
                tracks={topTracks}
                preview={preview}
                onListen={setListening}
                knownAlbums={albumById}
                isFull
              />
            )}

            <ArtistExtras cities={artist.cities} latest={artist.latest} />

            <div className="ap-links">
              <button type="button" className="hp-follow" aria-pressed={isFollowed} onClick={() => toggleFollow({ id: artistId, name, image })}>
                {isFollowed ? "following" : "+ follow"}
              </button>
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

        <TourDates artistId={artistId} artist={name} image={image} photos={photosFor(artist)} tour={artist.tour} tracks={topTracks} onListen={setListening} />

        <ArtistVideos key={`videos-${artistId}`} artist={{ id: artistId, name }} onOpen={() => preview.url && preview.toggle(preview.url)} />

        {albums.length > 0 && <AlbumRow title="Albums" albums={albums} grid linkArtists={false} />}
        <div ref={end} />
      </main>
      {listening && <ListenBubble {...listening} colors={colors} onClose={stopListening} />}
      <footer className="ap-footer">
        Thank you for visiting. <br />
        © 2025 Mufugi LLC. All rights reserved.
      </footer>
      <MenuBar />
    </div>
  );
}
