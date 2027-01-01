import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { tinyCover } from "./api";
import BigPlayer from "./BigPlayer";
import { close, skip, usePlayer } from "./player";
import { Icon, PlayButton, SeekBar } from "./PlayerParts";
import SongArtists from "./SongArtists";
import { shortName } from "./songNames";
import useArtColors from "./useArtColors";
import "./NowPlaying.css";

const FADE_OUT = 340; // Matches the closing animation in BigPlayer.css

// The player, on top of the menu on every page from the first song on, until the visitor closes it. Its cover
// and any empty part of it open the big one in its place (see BigPlayer.jsx), with the rest of the controls.
export default function NowPlaying() {
  const { song, secret, queue, isPlaying, isLoading, progress, length } = usePlayer();
  const dock = useRef(null);
  const cover = useRef(null);
  const [big, setBig] = useState(null); // "open", or "closing" while it fades out
  const isBig = big === "open";
  const isSecret = !!song && secret === song.preview;
  const colors = useArtColors(isSecret ? undefined : tinyCover(song?.image));
  // The last cover's colors stay until the next one's are read, so they fade into each other.
  const [tint, setTint] = useState(null);
  if (colors && colors !== tint) setTint(colors);

  const shrink = useCallback(() => {
    setBig((now) => now && "closing");
  }, []);
  useEffect(() => {
    if (big !== "closing") return;
    if (dock.current.querySelector(".bp").contains(document.activeElement)) cover.current.focus({ preventScroll: true });
    const timer = setTimeout(() => setBig(null), FADE_OUT);
    return () => clearTimeout(timer);
  }, [big]);
  // Another page or a click elsewhere makes it small again. The music plays on.
  const { pathname, search } = useLocation();
  useEffect(shrink, [shrink, pathname, search]);
  useEffect(() => {
    if (!isBig) return;
    const clicked = ({ target }) => target.isConnected && !dock.current?.contains(target) && shrink();
    document.addEventListener("click", clicked);
    return () => document.removeEventListener("click", clicked);
  }, [isBig, shrink]);
  if (!song) return null;

  const hasNext = queue.length > 1;
  const upNext = queue.slice(queue.findIndex(({ preview }) => preview === song.preview) + 1);
  const grow = () => !isSecret && setBig("open");

  return (
    <div ref={dock} className="now-dock" style={tint ? { "--now-1": tint[0], "--now-2": tint[1] } : undefined}>
      <div className={`now ${isBig ? "is-away" : ""}`} role="region" aria-label="Now playing" onClick={(event) => !event.target.closest("a, button, input") && grow()}>
        <button ref={cover} type="button" className="now-cover" aria-label="Open the player" title="Open the player" aria-expanded={isBig} disabled={isSecret} onClick={grow}>
          {isSecret ? <span className="now-secret" aria-hidden="true">?</span> : <img key={song.image} src={song.image} alt="" />}
        </button>
        <p className="now-text">
          <button type="button" className="now-name" title={isSecret ? undefined : song.name} tabIndex={-1} onClick={grow}>{isSecret ? "Who is this?" : shortName(song.name)}</button>
          {isSecret ? <span>keep or pass to find out</span> : <SongArtists key={song.preview} song={song} />}
        </p>
        <div className="now-controls">
          <PlayButton isPlaying={isPlaying} isLoading={isLoading} />
          <button type="button" aria-label="Next song" title="Next" disabled={!hasNext} onClick={() => skip(1)}><Icon name="next" /></button>
          <button type="button" aria-label="Stop and close the player" title="Stop and close" onClick={() => { setBig(null); close(); }}><Icon name="close" /></button>
        </div>
        <SeekBar progress={progress} length={length} />
      </div>
      {big && !isSecret && <BigPlayer isClosing={!isBig} upNext={upNext} hasNext={hasNext} colors={tint} onClose={shrink} />}
    </div>
  );
}
