import { useEffect } from "react";
import { Link } from "react-router-dom";
import { tinyCover } from "./api";
import { appleSearch } from "./appleMusic";
import { BILLION } from "./artist";
import FlipNumber from "./FlipNumber";
import PreviewButton from "./PreviewButton";
import { introduce } from "./recentPlays";
import tapSpot from "./tapSpot";
import useAppleSongs from "./useAppleSongs";

// An artist's top songs, for the artist and versus pages. The number plays a preview. The name asks
// for the listening bubble (`onListen`), which leads to the album or a music app.
// `isFull` is the artist page's version: two columns, flipping numbers and billion badges.
// `knownAlbums` saves the album page a request.
export default function ArtistSongs({ title, artist, artistId, tracks, preview, onListen, knownAlbums, isFull = false }) {
  const apple = useAppleSongs(artist, tracks);

  const toSong = (track, song) => ({
    id: track.id,
    name: track.name,
    artist,
    artistId,
    albumId: track.albumId,
    image: track.cover,
    streams: track.streams,
    apple: song?.url,
    preview: song?.preview,
  });
  useEffect(() => {
    if (apple.data) introduce(tracks.map((track, index) => toSong(track, apple.data[index])));
  });

  const player = preview.from(tracks.map((track, index) => toSong(track, apple.data?.[index])));

  // Ctrl, Cmd or Shift clicks still follow the link, to the album.
  const listenTo = (track, song) => (event) => {
    const spot = tapSpot(event);
    if (!spot) return;
    onListen({
      spot,
      name: track.name,
      album: track.albumId && { to: `/album?id=${track.albumId}`, state: knownAlbums?.get(track.albumId), cover: tinyCover(track.cover) },
      spotify: `https://open.spotify.com/track/${track.id}`,
      apple: song?.url ?? appleSearch(track.name, artist),
      song: toSong(track, song),
    });
  };

  return (
    <section className="ap-tracks is-airy">
      <h2>{title}</h2>
      {isFull && apple.data?.some((song) => song?.preview) && <p className="ap-hint">30-second previews provided courtesy of iTunes</p>}
      <ol
        className={isFull && tracks.length > 1 ? undefined : "is-single"}
        style={isFull ? { "--rows": Math.ceil(tracks.length / 2) } : undefined}
      >
        {tracks.map((track, index) => {
          const number = String(index + 1).padStart(2, "0");
          const song = apple.data?.[index];
          return (
            <li key={track.key} className="ap-track">
              {song?.preview ? (
                <PreviewButton number={number} name={track.name} url={song.preview} preview={player} />
              ) : (
                <span className="ap-number">{number}</span>
              )}
              <Link
                to={track.albumId ? `/album?id=${track.albumId}` : `/artistinfo?id=${artistId}`}
                state={knownAlbums?.get(track.albumId)}
                onClick={listenTo(track, song)}
                aria-haspopup="dialog"
              >
                <span className="ap-name">
                  <span className="line">{track.name}</span>
                  {isFull && track.streams >= BILLION && (
                    <span className="ae-billion">{Math.floor(track.streams / BILLION)}B+</span>
                  )}
                </span>
                <span className="ap-streams">
                  {isFull ? <FlipNumber value={track.streams} delay={index * 35} /> : track.streams.toLocaleString("en-US")}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
