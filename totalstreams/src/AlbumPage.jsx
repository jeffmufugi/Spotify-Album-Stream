import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { countOpen } from "./count";
import Footer from "./Footer";
import MenuBar from "./Menu";
import Arrow from "./Arrow";
import FlipNumber from "./FlipNumber";
import ListenBubble from "./ListenBubble";
import SaveButton from "./SaveButton";
import Stills from "./Stills";
import PreviewButton from "./PreviewButton";
import { introduce } from "./recentPlays";
import tapSpot from "./tapSpot";
import { refreshCounts } from "./playlistStore";
import { rememberAlbum } from "./recentAlbums";
import usePreview from "./usePreview";
import AlbumStats from "./AlbumStats";
import ChartLine from "./ChartLine";
import ArtistVideos from "./ArtistVideos";
import MoreAlbums from "./MoreAlbums";
import Reviews, { RateBar } from "./Reviews";
import { hasReviews } from "./reviewStore";
import useArtColors from "./useArtColors";
import { appleSearch, fetchAppleLinks } from "./appleMusic";
import { fetchAlbum, fetchAlbumMeta, largeCover, tinyCover } from "./api";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";

const NEW_FOR_DAYS = 60;

const isNew = (date) => {
  const age = Date.now() - new Date(date).getTime();
  return age >= 0 && age < NEW_FOR_DAYS * 24 * 60 * 60 * 1000;
};

// The full release date, or only as much of it as Spotify knows. When it only knows the
// year it says January 1, so that date alone counts as unknown unless marked as exact.
const releaseLabel = ({ date, precision, year }) => {
  if (!date) return year;
  const day = new Date(date);
  const isPlaceholder = day.getUTCMonth() === 0 && day.getUTCDate() === 1 && precision !== "DAY";
  if (precision === "YEAR" || (isPlaceholder && precision !== "MONTH")) return day.getUTCFullYear();
  return day.toLocaleDateString("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: precision === "MONTH" ? undefined : "numeric",
  });
};

// Long titles step down in size so they don't take over the page.
const titleSize = (name) => (name.length > 60 ? "is-long" : name.length > 28 ? "is-medium" : "");

export default function AlbumPage() {
  const location = useLocation();
  const albumId = new URLSearchParams(location.search).get("id");

  const [listening, setListening] = useState(null); // what the Spotify or Apple Music bubble is for
  const stopListening = useCallback(() => setListening(null), []);

  const [writing, setWriting] = useState(null); // The album they're writing a review of

  const preview = usePreview();

  const album = useQuery({ queryKey: ["album", albumId], queryFn: fetchAlbum, enabled: !!albumId });

  // Links from other pages already know the album's details. Direct visits fetch them, and
  // so do links from search, which only know the year.
  const known = location.state?.name && location.state?.image ? location.state : null;
  const fetched = useQuery({
    queryKey: ["albumMeta", albumId],
    queryFn: fetchAlbumMeta,
    enabled: !!albumId && !known?.date,
  });
  const meta = known
    ? {
        ...known,
        type: known.type ?? fetched.data?.type,
        date: known.date ?? fetched.data?.date,
        precision: known.precision ?? fetched.data?.precision,
      }
    : fetched.data;
  const colors = useArtColors(tinyCover(meta?.image));

  const tracks = album.data?.tracks;
  useEffect(() => {
    if (tracks) refreshCounts(tracks);
  }, [tracks]);
  const credited = tracks?.flatMap((track) => track.artists) ?? [];
  const artist = credited.find((a) => a.name === meta?.artist) ?? (meta?.artist ? { name: meta.artist } : credited[0]);
  const apple = useQuery({
    queryKey: ["apple", albumId],
    queryFn: () => fetchAppleLinks({ name: meta.name, artist: artist.name, tracks }),
    enabled: !!meta?.name && !!artist?.name && !!tracks,
    staleTime: Infinity,
    retry: 1,
  });

  const { name, image, type, date, precision, year } = meta ?? {};
  usePageTitle([name, artist?.name].filter(Boolean).join(" by "));
  useEffect(() => {
    if (tracks && name) countOpen("album", albumId, [name, artist?.name].filter(Boolean).join(" · "));
    if (tracks && name && image) rememberAlbum({ albumId, name, image, type, date, precision, year, artist: artist?.name, artistId: artist?.id });
  }, [tracks, albumId, name, image, type, date, precision, year, artist?.name, artist?.id]);

  // The song as playlists keep it.
  const toSong = (track, index) => ({
    id: track.id,
    name: track.name,
    artist: track.artists?.[0]?.name ?? artist?.name,
    artistId: track.artists?.[0]?.id ?? artist?.id,
    albumId,
    image: meta.image,
    streams: track.streams,
    apple: apple.data?.tracks[index].url,
    preview: apple.data?.tracks[index].preview,
  });
  useEffect(() => {
    if (tracks && meta && apple.data) introduce(tracks.map(toSong));
  });

  if (!albumId || album.error || (fetched.error && !known)) {
    return (
      <div className="ap">
        <p className="ap-message" role="alert">
          {albumId ? "Couldn't load this album. Please try again later." : "No album selected."}
          <Link to="/search">Search for an album</Link>
        </p>
        <MenuBar />
      </div>
    );
  }

  if (!meta) {
    return (
      <div className="ap">
        <p className="ap-message" role="status">Loading…</p>
        <MenuBar />
      </div>
    );
  }

  const rated = hasReviews && artist?.id ? { albumId, name, artist: artist.name, artistId: artist.id, image } : null;

  // Opens the bubble. Ctrl, Cmd or Shift clicks still follow the link, to Spotify.
  const listenTo = (index) => (event) => {
    const spot = tapSpot(event);
    if (spot) setListening({ index, ...spot });
  };
  const spotifyAlbum = `https://open.spotify.com/album/${albumId}`;
  const spotifyTrack = (track) => `https://open.spotify.com/track/${track.id}`;
  const listeningTrack = tracks?.[listening?.index];
  const appleUrl = apple.data?.url ?? appleSearch(meta.name, artist?.name);

  return (
    <div className="ap">
      {colors && <div key={`glow-${albumId}`} className="ap-glow" style={{ "--art-1": colors[0], "--art-2": colors[1] }} />}
      <main className="ap-main">
        <div className="ap-info">
          <p className="ap-kind">
            {meta.type || "Album"}
            {meta.date && isNew(meta.date) && <span className="ap-new">New</span>}
            <SaveButton kind="album" item={{ albumId, name, image, type, date, precision, year, artist: artist?.name, artistId: artist?.id }} look="text" />
          </p>
          <h1 className={`ap-title ${titleSize(meta.name)}`}>{meta.name}</h1>
          <p className="ap-artist">
            {artist?.id ? (
              <Link className="txtx1" to={`/artistinfo?id=${artist.id}`}>{artist.name}</Link>
            ) : (
              artist?.name ?? "\u00a0"
            )}
            {meta.year && <span> · {releaseLabel(meta)}</span>}
          </p>
          {artist?.id && date && <ChartLine album={{ name, artistId: artist.id, date }} />}
          {hasReviews && (rated || !tracks) && <RateBar key={`rate-${albumId}`} album={rated} onWrite={() => setWriting(albumId)} />}

          <section className="ap-total">
            <div>
              <h2>Total streams:</h2>
              <p>{album.data ? <FlipNumber value={album.data.total} /> : "Counting…"}</p>
              <small className="ap-from">Spotify streams</small>
            </div>
            <a className="ap-listen" href={spotifyAlbum} onClick={listenTo(null)} target="_blank" rel="noreferrer" aria-haspopup="dialog">
              <span>listen</span>
              <Arrow />
            </a>
          </section>

          <section className="ap-tracks">
            <h2>Tracklist:</h2>
            {apple.data?.tracks.some((track) => track.preview) && (
              <p className="ap-hint">30-second previews provided courtesy of iTunes</p>
            )}
            {tracks ? (
              <ol style={{ "--rows": Math.ceil(tracks.length / 2) }} className={tracks.length > 1 ? "" : "is-single"}>
                {tracks.map((track, index) => (
                  <li key={track.uid} className="ap-track">
                    {apple.data?.tracks[index].preview ? (
                      <PreviewButton
                        number={String(index + 1).padStart(2, "0")}
                        name={track.name}
                        url={apple.data.tracks[index].preview}
                        preview={preview.from(tracks.map(toSong))}
                      />
                    ) : (
                      <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>
                    )}
                    <a href={spotifyTrack(track)} onClick={listenTo(index)} target="_blank" rel="noreferrer" aria-haspopup="dialog">
                      <span className="ap-name"><span className="line">{track.name}</span></span>
                      <span className="ap-streams"><FlipNumber value={track.streams} delay={index * 35} /></span>
                    </a>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="ap-number" role="status">Loading…</p>
            )}
          </section>

          {tracks && <AlbumStats tracks={tracks} total={album.data.total} colors={colors} />}

          <div className="ap-links">
            {artist?.id && (
              <Link to={`/artistinfo?id=${artist.id}`}>
                <span>More from {artist.name}</span>
                <Arrow />
              </Link>
            )}
            <Link to="/search">
              <span>Find another album</span>
              <Arrow />
            </Link>
          </div>
        </div>

        <div className="ap-cover">
          <img src={largeCover(meta.image)} alt={`${meta.name} cover`} width="640" height="640" />
        </div>
      </main>
      {rated && <Reviews key={`reviews-${albumId}`} album={rated} isWriting={writing === albumId} setWriting={(isOn) => setWriting(isOn ? albumId : null)} />}
      {tracks && artist && (
        <ArtistVideos
          key={`videos-${albumId}`}
          artist={artist}
          album={albumId}
          tracks={tracks}
        />
      )}
      {tracks && artist && <MoreAlbums key={albumId} albumId={albumId} artist={artist} />}
      {tracks && artist?.id && <div className="hp"><Stills key={`stills-${albumId}`} artist={artist} /></div>}
      {listening && (
        <ListenBubble
          spot={listening}
          name={listeningTrack?.name ?? meta.name}
          spotify={listeningTrack ? spotifyTrack(listeningTrack) : spotifyAlbum}
          apple={(listeningTrack && apple.data?.tracks[listening.index].url) ?? appleUrl}
          song={listeningTrack && toSong(listeningTrack, listening.index)}
          colors={colors}
          onClose={stopListening}
        />
      )}
      <Footer>
        Thank you for visiting.
      </Footer>
      <MenuBar />
    </div>
  );
}
