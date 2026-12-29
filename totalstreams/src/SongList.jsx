import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AddButton from "./AddButton";
import { tinyCover } from "./api";
import { appleSearch } from "./appleMusic";
import ArtistLinks from "./ArtistLinks";
import ListenBubble from "./ListenBubble";
import PreviewButton from "./PreviewButton";
import { introduce } from "./recentPlays";
import tapSpot from "./tapSpot";
import useArtColors from "./useArtColors";

const FEW = 10;

// A list of songs in the shape playlists keep them. `note` is what to say on the right instead of the
// streams. `onAdd` hears about songs the visitor adds. `isNarrow` keeps it to one column. Long lists open up on request.
export default function SongList({ title, hint, songs, preview, note, onAdd, isNarrow = false }) {
  const [isOpen, setOpen] = useState(false);
  const [listening, setListening] = useState(null); // the song the bubble is for, and where it opens
  const stopListening = useCallback(() => setListening(null), []);
  const heard = listening?.song;
  const colors = useArtColors(tinyCover(heard?.image));
  useEffect(() => introduce(songs), [songs]);

  const listenTo = (song) => (event) => {
    const spot = tapSpot(event);
    if (spot) setListening({ song, spot });
  };
  const shown = isOpen ? songs : songs.slice(0, FEW);

  return (
    <section className={`${isNarrow ? "" : "hp-section"} ap-tracks hp-songs`}>
      {title && <h2>{title}</h2>}
      {hint && <p className="ap-hint">{hint}</p>}
      <ol style={{ "--rows": Math.ceil(shown.length / 2) }} className={shown.length > 1 && !isNarrow ? undefined : "is-single"}>
        {shown.map((song, index) => {
          const number = String(index + 1).padStart(2, "0");
          return (
            <li key={song.id} className="ap-track">
              {song.preview ? (
                <PreviewButton number={number} name={song.name} url={song.preview} preview={preview} />
              ) : (
                <span className="ap-number">{number}</span>
              )}
              <div className="ap-row">
                <img src={song.image} alt="" width="40" height="40" loading="lazy" decoding="async" />
                <span className="ap-name">
                  <Link to={`/album?id=${song.albumId}`} onClick={listenTo(song)} className="ap-open line" aria-haspopup="dialog">{song.name}</Link>
                  <ArtistLinks name={song.artist} id={song.artistId} />
                </span>
                <span className="ap-streams">{note ? note(song) : song.streams ? song.streams.toLocaleString("en-US") : "—"}</span>
              </div>
              <AddButton song={song} className="hp-icon" onAdd={onAdd} />
            </li>
          );
        })}
      </ol>
      {songs.length > FEW && (
        <button type="button" className="yo-more" onClick={() => setOpen(!isOpen)}>
          <span className="line">{isOpen ? "show fewer" : `show all ${songs.length}`}</span>
        </button>
      )}
      {heard && (
        <ListenBubble
          spot={listening.spot}
          name={heard.name}
          album={{ to: `/album?id=${heard.albumId}`, cover: tinyCover(heard.image) }}
          spotify={`https://open.spotify.com/track/${heard.id}`}
          apple={heard.apple ?? appleSearch(heard.name, heard.artist)}
          song={heard}
          colors={colors}
          onClose={stopListening}
        />
      )}
    </section>
  );
}
