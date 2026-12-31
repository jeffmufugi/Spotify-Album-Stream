import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import AddButton from "./AddButton";
import { tinyCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import ListenBubble from "./ListenBubble";
import { close, mute, pause, playFromQueue, repeat, resume, seek, setVolume, shuffle, skip, usePlayer } from "./player";
import PlayMark from "./PlayMark";
import songLinks from "./songLinks";
import useArtColors from "./useArtColors";
import "./NowPlaying.css";

const ICONS = {
  back: "M12.5 3.5v9L6 8zM4 3.5v9",
  next: "M3.5 3.5v9L10 8zM12 3.5v9",
  shuffle: "M1.5 4.5h2.4c1 0 1.9.5 2.4 1.3l3 4.4c.5.8 1.4 1.3 2.4 1.3h2.5M1.5 11.5h2.4c1 0 1.9-.5 2.4-1.3M9.3 5.8c.5-.8 1.4-1.3 2.4-1.3h2.5M12.4 2.5l2 2-2 2M12.4 9.5l2 2-2 2",
  repeat: "M2.5 7V6a2.5 2.5 0 012.5-2.5h8M11 1.5l2 2-2 2M13.5 9v1a2.5 2.5 0 01-2.5 2.5H3M5 14.5l-2-2 2-2",
  loud: "M2 6v4h2.5L8 13V3L4.5 6zM10.5 5.8a3 3 0 010 4.4M12.4 3.8a6 6 0 010 8.4",
  quiet: "M2 6v4h2.5L8 13V3L4.5 6zM10.5 5.8a3 3 0 010 4.4",
  mute: "M2 6v4h2.5L8 13V3L4.5 6zM11 6l4 4M15 6l-4 4",
  list: "M2 4h12M2 8h12M2 12h7",
  close: "M4 4l8 8M12 4l-8 8",
  more: "M3.5 10L8 5.5l4.5 4.5",
};
const Icon = ({ name, children }) => <svg className={`now-icon is-${name}`} viewBox="0 0 16 16" aria-hidden="true"><path d={ICONS[name]} />{children}</svg>;
const showTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const REPEAT = { off: "Repeat is off", all: "Repeating all of them", one: "Repeating this song" };

// What's coming up. Picking one plays it.
const UpNext = ({ songs, onClose }) => (
  <section className="now-queue" aria-label="Up next">
    <header>
      <h2>Up next</h2>
      <button type="button" aria-label="Close the list" onClick={onClose}><Icon name="close" /></button>
    </header>
    <ol>
      {songs.map((song) => (
        <li key={song.preview}>
          <button type="button" onClick={() => playFromQueue(song)}>
            <img src={song.image} alt="" width="40" height="40" loading="lazy" />
            <span><span>{song.name}</span><span>{song.artist}</span></span>
          </button>
        </li>
      ))}
    </ol>
  </section>
);

// The player, on top of the menu on every page from the first song on, until the visitor closes it. The cover
// opens the song's album, Spotify or Apple Music. The rarer controls wait in a row that opens.
export default function NowPlaying() {
  const { song, queue, isPlaying, isLoading, progress, length, isShuffled, repeat: repeats, volume, isMuted } = usePlayer();
  const dock = useRef(null);
  const bar = useRef(null);
  const [isOpen, setOpen] = useState(false); // The extra row
  const [hasList, setList] = useState(false);
  const [listening, setListening] = useState(null); // the song the bubble is for, and where it opens
  const stopListening = useCallback(() => setListening(null), []);
  const wasOpen = useRef(false); // The tap that closes the bubble shouldn't open it again
  const heard = listening?.song;
  const colors = useArtColors(tinyCover(song?.image));
  // The last cover's colors stay until the next one's are read, so they fade into each other.
  const [tint, setTint] = useState(null);
  if (colors && colors !== tint) setTint(colors);
  const upNext = queue.slice(queue.findIndex(({ preview }) => preview === song?.preview) + 1);
  const isListed = hasList && upNext.length > 0;
  // Another page, a tap elsewhere or Escape closes the list. The music plays on.
  const { pathname, search } = useLocation();
  useEffect(() => setList(false), [pathname, search]);
  useEffect(() => {
    if (!isListed) return;
    const leave = (event) => {
      if (event.key ? event.key === "Escape" : !dock.current?.contains(event.target)) setList(false);
    };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("keydown", leave);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("keydown", leave);
    };
  }, [isListed]);
  if (!song) return null;

  const hasNext = queue.length > 1;
  const listen = ({ currentTarget }) => {
    if (wasOpen.current) return;
    const { left, width } = currentTarget.getBoundingClientRect();
    const { top, bottom } = bar.current.getBoundingClientRect();
    setListening({ song, spot: { x: left + width / 2, top, bottom } });
  };
  const opensBubble = {
    "aria-haspopup": "dialog",
    "aria-expanded": !!listening,
    onPointerDown: () => (wasOpen.current = !!listening),
    onKeyDown: () => (wasOpen.current = false),
    onClick: listen,
  };
  const leave = () => {
    stopListening();
    setList(false);
    setOpen(false);
    close();
  };

  const isSilent = isMuted || volume === 0;

  return (
    <>
      <div ref={dock} className="now-dock">
        {isListed && <UpNext songs={upNext} onClose={() => setList(false)} />}
        <div ref={bar} className="now" role="region" aria-label="Now playing" style={tint ? { "--now-1": tint[0], "--now-2": tint[1] } : undefined}>
          <button
            type="button"
            className="now-cover"
            aria-label="Open the album, Spotify or Apple Music"
            title="Listen on"
            {...opensBubble}
          >
            <img key={song.image} src={song.image} alt="" />
          </button>
          <p className="now-text">
            <span className="now-name">{song.name}</span>
            <ArtistLinks name={song.artist} id={song.artistId} />
          </p>
          <div className="now-controls">
            <button type="button" className={`now-play ${isLoading ? "is-loading" : ""}`} aria-label={isPlaying ? "Pause" : "Play"} onClick={isPlaying ? pause : resume}>
              <PlayMark isPlaying={isPlaying} />
            </button>
            <button type="button" aria-label="Next song" title="Next" disabled={!hasNext} onClick={() => skip(1)}><Icon name="next" /></button>
            <button type="button" className="now-toggle" aria-label={isOpen ? "Fewer controls" : "More controls"} aria-expanded={isOpen} onClick={() => { setOpen(!isOpen); setList(false); }}><Icon name="more" /></button>
          </div>
          <input
            type="range"
            className="now-seek"
            aria-label="Place in the song"
            aria-valuetext={`${showTime(progress * length)} of ${showTime(length)}`}
            min="0"
            max="1"
            step="0.005"
            value={progress}
            style={{ "--part": progress }}
            onChange={(event) => seek(Number(event.target.value))}
          />
          {isOpen && (
            <div className="now-more">
              <button type="button" className="now-full" title="Hear it on Spotify or Apple Music" {...opensBubble}>Full song</button>
              <button type="button" aria-label="Previous song" title="Previous" onClick={() => skip(-1)}><Icon name="back" /></button>
              <button type="button" aria-label="Shuffle" title="Shuffle" aria-pressed={isShuffled} disabled={queue.length < 3} onClick={shuffle}><Icon name="shuffle" /></button>
              <button type="button" aria-label={REPEAT[repeats]} title={REPEAT[repeats]} aria-pressed={repeats !== "off"} onClick={repeat}>
                <Icon name="repeat">{repeats === "one" && <text x="8" y="10.2" textAnchor="middle">1</text>}</Icon>
              </button>
              <span className="now-volume">
                <button type="button" aria-label={isSilent ? "Sound on" : "Mute"} title={isSilent ? "Sound on" : "Mute"} onClick={mute}><Icon name={isSilent ? "mute" : volume < 0.5 ? "quiet" : "loud"} /></button>
                <input type="range" aria-label="Volume" min="0" max="1" step="0.02" value={isSilent ? 0 : volume} style={{ "--part": isSilent ? 0 : volume }} onChange={(event) => setVolume(Number(event.target.value))} />
              </span>
              <button type="button" aria-label="Up next" title="Up next" aria-expanded={isListed} disabled={upNext.length === 0} onClick={() => setList(!hasList)}><Icon name="list" /></button>
              <AddButton song={song} />
              <button type="button" aria-label="Close the player" title="Close" onClick={leave}><Icon name="close" /></button>
            </div>
          )}
        </div>
      </div>
      {heard && <ListenBubble spot={listening.spot} name={heard.name} song={heard} {...songLinks(heard).bubble} colors={colors} onClose={stopListening} />}
    </>
  );
}
