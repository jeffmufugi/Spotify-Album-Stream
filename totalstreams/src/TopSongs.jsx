import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { tinyCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import AddButton from "./AddButton";
import { appleSearch } from "./appleMusic";
import ChartMove from "./ChartMove";
import ListenBubble from "./ListenBubble";
import PastDay from "./PastDay";
import { toSong } from "./songPool"; // Also introduces these songs to recentPlays.js
import PreviewButton from "./PreviewButton";
import tapSpot from "./tapSpot";
import useArtColors from "./useArtColors";

// A list of songs with their streams. The number plays a preview, and the rest of the row opens
// the bubble, which leads to the album or a music app. `knownAlbums` saves the album page a request.
// A song with a `day` shows that day's streams in place of its total, and one without an `albumId` has its album
// looked up once that's asked for. `children` go above the list.
// `daily` adds each song's latest day, by its ID, and `moves` how far it moved on the chart.
export default function TopSongs({ title, hint, songs, knownAlbums, preview, daily, moves, children }) {
  const [listening, setListening] = useState(null); // the song the bubble is for, and where it opens
  const stopListening = useCallback(() => setListening(null), []);
  const song = listening?.song;
  const colors = useArtColors(tinyCover(song?.image));

  const player = preview.from(songs.map(toSong));
  const listenTo = (song) => (event) => {
    const spot = tapSpot(event);
    if (spot) setListening({ song, spot });
  };

  return (
    <section className="hp-section ap-tracks hp-songs">
      <h2>{title}</h2>
      <p className="ap-hint">{hint ?? "Spotify streams · 30-second previews from Apple Music"}</p>
      {children}
      <ol style={{ "--rows": Math.ceil(songs.length / 2) }}>
        {songs.map((song, index) => {
          const number = String(index + 1).padStart(2, "0");
          return (
            <li key={song.id} className="ap-track">
              {song.apple?.preview ? (
                <PreviewButton number={number} name={song.name} url={song.apple.preview} preview={player} />
              ) : (
                <span className="ap-number">{number}</span>
              )}
              <div className="ap-row">
                <img src={song.image} alt="" width="40" height="40" loading="lazy" decoding="async" />
                <span className="ap-name">
                  <Link
                    to={song.albumId ? `/album?id=${song.albumId}` : `/search?q=${encodeURIComponent(`${song.name} ${song.artist}`)}`}
                    state={knownAlbums.get(song.albumId)}
                    onClick={listenTo(song)}
                    className="ap-open line"
                    aria-haspopup="dialog"
                  >
                    {song.name}
                  </Link>
                  <ChartMove move={moves?.get(song.id)} />
                  <ArtistLinks artists={song.artists?.slice(0, 3)} name={song.artist} id={song.artistId} />
                </span>
                <span className="ap-streams">{(song.day ?? song.streams).toLocaleString("en-US")}<PastDay daily={daily?.[song.id]} isShort /></span>
              </div>
              <AddButton song={toSong(song)} className="hp-icon" />
            </li>
          );
        })}
      </ol>
      {song && (
        <ListenBubble
          spot={listening.spot}
          name={song.name}
          album={{
            ...(song.albumId
              ? { to: `/album?id=${song.albumId}`, state: knownAlbums.get(song.albumId) }
              : { find: { album: song.album, song: song.name, artist: song.artist, artistId: song.artistId } }),
            cover: tinyCover(song.image),
          }}
          spotify={`https://open.spotify.com/track/${song.id}`}
          apple={song.apple?.url ?? appleSearch(song.name, song.artist)}
          song={toSong(song)}
          colors={colors}
          onClose={stopListening}
        />
      )}
    </section>
  );
}
