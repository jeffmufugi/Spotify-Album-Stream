import { useCallback, useRef, useState } from "react";
import AddButton from "./AddButton";
import { tinyCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import ListenBubble from "./ListenBubble";
import PlayMark from "./PlayMark";
import songLinks from "./songLinks";
import useArtColors from "./useArtColors";

// Sits on top of the menu while a song plays, wherever the visitor has scrolled to. The note opens the
// song's album, Spotify or Apple Music.
export default function NowPlaying({ song, preview, onBack, onNext }) {
  const bar = useRef(null);
  const [listening, setListening] = useState(null); // the song the bubble is for, and where it opens
  const stopListening = useCallback(() => setListening(null), []);
  const wasOpen = useRef(false); // The tap that closes the bubble shouldn't open it again
  const heard = listening?.song;
  const colors = useArtColors(tinyCover(song.image));

  const listen = ({ currentTarget }) => {
    if (wasOpen.current) return;
    const { left, width } = currentTarget.getBoundingClientRect();
    const { top, bottom } = bar.current.getBoundingClientRect();
    setListening({ song, spot: { x: left + width / 2, top, bottom } });
  };

  return (
    <>
      <div ref={bar} className="hp-now" role="region" aria-label="Now playing">
        <div className="hp-now-line" style={{ transform: `scaleX(${preview.progress})` }} />
        <img src={song.image} alt="" width="40" height="40" />
        <p>
          <span className="hp-now-name">{song.name}</span>
          <ArtistLinks name={song.artist} id={song.artistId} />
        </p>
        <button
          type="button"
          className="hp-icon"
          aria-label="Open the album, Spotify or Apple Music"
          title="Listen on"
          aria-haspopup="dialog"
          aria-expanded={!!listening}
          onPointerDown={() => (wasOpen.current = !!listening)}
          onKeyDown={() => (wasOpen.current = false)}
          onClick={listen}
        >
          <svg className="hp-note" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M6 12V3.6l7-1.4v8.4M6 6l7-1.4" />
            <ellipse cx="4.2" cy="12" rx="1.8" ry="1.5" />
            <ellipse cx="11.2" cy="10.6" rx="1.8" ry="1.5" />
          </svg>
        </button>
        <AddButton song={song} className="hp-icon" />
        {onBack && <button type="button" className="hp-icon" aria-label="Previous song" onClick={onBack}>←</button>}
        <button type="button" className="hp-icon" aria-label="Stop" onClick={() => preview.toggle(song.preview)}>
          <PlayMark isPlaying />
        </button>
        {onNext && <button type="button" className="hp-icon" aria-label="Next song" onClick={onNext}>→</button>}
      </div>
      {heard && <ListenBubble spot={listening.spot} name={heard.name} {...songLinks(heard).bubble} colors={colors} onClose={stopListening} />}
    </>
  );
}
