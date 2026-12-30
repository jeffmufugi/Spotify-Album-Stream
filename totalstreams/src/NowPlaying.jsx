import { useCallback, useRef, useState } from "react";
import AddButton from "./AddButton";
import { tinyCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import ListenBubble from "./ListenBubble";
import { close, pause, resume, skip, usePlayer } from "./player";
import PlayMark from "./PlayMark";
import songLinks from "./songLinks";
import useArtColors from "./useArtColors";
import "./NowPlaying.css";

// The player, on top of the menu on every page from the first song on, until the visitor closes it. The
// note opens the song's album, Spotify or Apple Music.
export default function NowPlaying() {
  const { song, queue, isPlaying, progress } = usePlayer();
  const bar = useRef(null);
  const [listening, setListening] = useState(null); // the song the bubble is for, and where it opens
  const stopListening = useCallback(() => setListening(null), []);
  const wasOpen = useRef(false); // The tap that closes the bubble shouldn't open it again
  const heard = listening?.song;
  const colors = useArtColors(tinyCover(song?.image));
  if (!song) return null;

  const listen = ({ currentTarget }) => {
    if (wasOpen.current) return;
    const { left, width } = currentTarget.getBoundingClientRect();
    const { top, bottom } = bar.current.getBoundingClientRect();
    setListening({ song, spot: { x: left + width / 2, top, bottom } });
  };

  const leave = () => {
    stopListening();
    close();
  };

  return (
    <>
      <div ref={bar} className="now" role="region" aria-label="Now playing">
        <div className="now-line" style={{ transform: `scaleX(${progress})` }} />
        <img src={song.image} alt="" width="40" height="40" />
        <p>
          <span className="now-name">{song.name}</span>
          <ArtistLinks name={song.artist} id={song.artistId} />
        </p>
        <button
          type="button"
          aria-label="Open the album, Spotify or Apple Music"
          title="Listen on"
          aria-haspopup="dialog"
          aria-expanded={!!listening}
          onPointerDown={() => (wasOpen.current = !!listening)}
          onKeyDown={() => (wasOpen.current = false)}
          onClick={listen}
        >
          <svg className="now-note" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M6 12V3.6l7-1.4v8.4M6 6l7-1.4" />
            <ellipse cx="4.2" cy="12" rx="1.8" ry="1.5" />
            <ellipse cx="11.2" cy="10.6" rx="1.8" ry="1.5" />
          </svg>
        </button>
        <AddButton song={song} className="now-add" />
        {queue.length > 1 && <button type="button" aria-label="Previous song" onClick={() => skip(-1)}>←</button>}
        <button type="button" aria-label={isPlaying ? "Pause" : "Play"} onClick={isPlaying ? pause : resume}>
          <PlayMark isPlaying={isPlaying} />
        </button>
        {queue.length > 1 && <button type="button" aria-label="Next song" onClick={() => skip(1)}>→</button>}
        <button type="button" className="now-close" aria-label="Close the player" onClick={leave}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </button>
      </div>
      {heard && <ListenBubble spot={listening.spot} name={heard.name} song={heard} {...songLinks(heard).bubble} colors={colors} onClose={stopListening} />}
    </>
  );
}
