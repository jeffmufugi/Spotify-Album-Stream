import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getJson, tinyPhoto } from "./api";
import { fetchArtist, photosFor, toAlbums } from "./artist";
import Footer from "./Footer";
import { tours } from "./charts.json";
import useArtColors from "./useArtColors";
import { countOpen } from "./count";
import useNear from "./useNear";
import usePreview from "./usePreview";
import { newestFirst, pickBiggest } from "./biggestAlbum";
import AlbumRow from "./AlbumRow";
import ArtistExtras from "./ArtistExtras";
import ArtistSongs from "./ArtistSongs";
import ArtistVideos from "./ArtistVideos";
import Arrow from "./Arrow";
import FollowButton from "./FollowButton";
import FlipNumber from "./FlipNumber";
import ListenBubble from "./ListenBubble";
import MenuBar from "./Menu";
import Stills from "./Stills";
import TourDates from "./TourDates";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";

export default function ArtistPage() {
  const artistId = new URLSearchParams(useLocation().search).get("id");
  const { data: artist, error } = useQuery({
    queryKey: ["artistOverview", artistId],
    queryFn: fetchArtist,
    enabled: !!artistId,
  });
  usePageTitle(artist?.name);

  useEffect(() => {
    if (artist?.name) countOpen("artist", artistId, artist.name);
  }, [artistId, artist?.name]);

  const colors = useArtColors(tinyPhoto(artist?.image));
  const preview = usePreview();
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
  // The newest first. Their biggest one may be older than the first 10, and then it follows them.
  const listed = allAlbums?.length ? allAlbums : artist.albums;
  const { biggest } = artist;
  const albums = biggest && !pickBiggest(listed, biggest) ? newestFirst([...listed, biggest]) : listed;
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

            {monthlyListeners > 0 && (
              <section className="ap-total">
                <div>
                  <h2>Monthly listeners:</h2>
                  <p><FlipNumber value={monthlyListeners} /></p>
                  <small className="ap-from">on Spotify</small>
                </div>
              </section>
            )}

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

            <ArtistExtras latest={artist.latest} />

            <div className="ap-links">
              <FollowButton key={artistId} artist={{ id: artistId, name, image }} />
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

        <TourDates artistId={artistId} artist={name} image={image} photos={photosFor(artist)} tour={artist.tour.dates.length > 0 ? artist.tour : tours.find((tour) => tour.artistId === artistId) ?? artist.tour} tracks={topTracks} onListen={setListening} />

        <ArtistVideos key={`videos-${artistId}`} artist={{ id: artistId, name }} />

        {albums.length > 0 && <AlbumRow title="Albums" albums={albums} biggest={biggest} grid linkArtists={false} />}
        <div ref={end} />
        <Stills key={`stills-${artistId}`} artist={{ id: artistId, name }} />
      </main>
      {listening && <ListenBubble {...listening} colors={colors} onClose={stopListening} />}
      <Footer>
        Thank you for visiting.
      </Footer>
      <MenuBar />
    </div>
  );
}
