import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import AddButton from "./AddButton";
import AlbumLink from "./AlbumLink";
import { bigCover } from "./api";
import Arrow from "./Arrow";
import { pickFloating, SPOTS, units } from "./floatSpots";
import { canBend, drawBend } from "./glass";
import PlayMark from "./PlayMark";
import ListenBubble from "./ListenBubble";
import { playFromQueue, skip, toggle, usePlayer } from "./player";
import { Icon, PlayButton, RepeatButton, SeekBar, showTime, ShuffleButton, UpNext, Volume } from "./PlayerParts";
import SongArtists from "./SongArtists";
import { shortName } from "./songNames";
import { introduce, recentPlays } from "./recentPlays";
import songLinks from "./songLinks";
import { pool } from "./songPool";
import tapSpot from "./tapSpot";
import "./BigPlayer.css";

const SIDES = [0, 1]; // The covers' four columns, twice next to each other

// Everyone's first song before anyone's second, so no artist fills the screen.
const takeTurns = (songs) => {
  const turns = new Map();
  const placed = songs.map((song) => {
    const turn = turns.get(song.artist) ?? 0;
    turns.set(song.artist, turn + 1);
    return { song, turn };
  });
  return placed.sort((a, b) => a.turn - b.turn).map(({ song }) => song);
};

// What floats behind the player: covers from the queue, what they played lately, then popular songs in a new
// order each time. One of each cover.
const findFloating = ({ song, queue }) => {
  const popular = pool.map((item) => [Math.random(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);
  const songs = takeTurns([...queue, ...recentPlays.get(), ...popular].filter(({ preview, image }) => preview && image && image !== song.image));
  return pickFloating(songs, SPOTS.length * SIDES.length).map((index) => songs[index]);
};

// One piece of clear glass that bends what's behind its edge, like the menu's (see glass.js).
const Pane = ({ className, children }) => {
  const pane = useRef(null);
  const id = `bend-${useId().replace(/:/g, "")}`;
  const [bend, setBend] = useState(null);
  useLayoutEffect(() => {
    if (!canBend) return undefined;
    const draw = () => {
      const { offsetWidth: width, offsetHeight: height } = pane.current ?? {};
      if (!width) return;
      const corner = parseFloat(getComputedStyle(pane.current).borderTopLeftRadius);
      setBend((last) => (last?.width === width && last.height === height ? last : { width, height, url: drawBend(width, height, Math.min(corner, height / 2)) }));
    };
    draw(); // Before it's first seen, as changing it while it fades in can leave it blank
    const observer = new ResizeObserver(draw);
    observer.observe(pane.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={pane} className={`bp-pane ${className}`}>
      <span className="bp-glass" style={bend ? { "--bend": `url(#${id})` } : undefined} />
      {bend && (
        <svg className="menu-bend" width="0" height="0" aria-hidden="true">
          <filter id={id} x="0" y="0" width={bend.width} height={bend.height} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={bend.url} x="0" y="0" width={bend.width} height={bend.height} preserveAspectRatio="none" result="edge" />
            <feDisplacementMap in="SourceGraphic" in2="edge" scale="30" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      {children}
    </div>
  );
};

// The small player, grown: a wide panel in its place. Album covers float by behind all of it, the song's own
// stands on the left, and the controls are on small pieces of glass along the edges, so the covers between them can be
// tapped to play. The page around it stays there to use.
export default function BigPlayer({ isClosing, upNext, hasNext, colors, onClose }) {
  const player = usePlayer();
  const { song, queue, isPlaying, isLoading, progress, length, isShuffled, repeat, volume, isMuted } = player;
  const panel = useRef(null);
  const [floating] = useState(() => findFloating(player)); // The same ones until it closes
  const [hasList, setList] = useState(false);
  const [listening, setListening] = useState(null); // the song the bubble is for, and where it opens
  const stopListening = useCallback(() => setListening(null), []);
  const isListed = hasList && upNext.length > 0;
  const [first] = useState(song.image); // Its cover grows out of the small player's. Later ones just appear.
  // Where the small player is, which this one grows out of and shrinks back into (see BigPlayer.css)
  useLayoutEffect(() => {
    const body = panel.current.querySelector(".bp-body");
    const cover = body.querySelector(".bp-stage img");
    const big = body.getBoundingClientRect();
    const small = panel.current.parentElement.querySelector(".now").getBoundingClientRect();
    const size = cover.offsetWidth;
    const { offsetLeft, offsetTop } = cover.offsetParent;
    const from = {
      "--cut-top": `${small.top - big.top}px`,
      "--cut-side": `${small.left - big.left}px`,
      "--cover-x": `${small.left - big.left - offsetLeft - cover.offsetLeft}px`,
      "--cover-y": `${small.top - big.top - offsetTop - cover.offsetTop}px`,
      "--cover-size": small.height / size,
    };
    for (const [name, value] of Object.entries(from)) body.style.setProperty(name, value);
  }, [isClosing]);
  useEffect(() => introduce(floating), [floating]); // So they count as played
  useEffect(() => panel.current.focus({ preventScroll: true }), []);
  useEffect(() => {
    const pressed = ({ key }) => {
      if (key !== "Escape" || listening || document.querySelector("dialog[open]")) return; // Those close first
      if (isListed) setList(false);
      else onClose();
    };
    document.addEventListener("keydown", pressed);
    return () => document.removeEventListener("keydown", pressed);
  }, [listening, isListed, onClose]);

  const play = (next) => (queue.some(({ preview }) => preview === next.preview) ? playFromQueue(next) : toggle(next.preview, floating));
  const listen = (event) => {
    const spot = tapSpot(event);
    if (spot) setListening({ song, spot });
  };
  const heard = listening?.song;
  const { album } = songLinks(song).bubble;

  return (
    <section ref={panel} tabIndex={-1} className={`bp ${isPlaying ? "is-playing" : ""} ${isClosing ? "is-closing" : ""}`} aria-label="Player">
      {isListed && <UpNext songs={upNext} onClose={() => setList(false)} />}
      <div className="bp-body">
        {/* The space between the covers makes it small again. Other buttons do all of this too, so keyboards and
            screen readers skip the moving covers. */}
        <div className="bp-covers" aria-hidden="true" onClick={(event) => !event.target.closest("button") && onClose()}>
          <div className="bp-floating">
            {[0, 100].map((below) =>
              SIDES.map((side) =>
                SPOTS.map(({ left, top, size }, spot) => {
                  const item = floating[(side * SPOTS.length + spot) % floating.length];
                  return (
                    <button
                      key={`${below}-${side}-${spot}`}
                      type="button"
                      tabIndex={-1}
                      title={`${item.name} · ${item.artist}`}
                      style={{ left: units(left + side * 100), top: units(top + below), width: units(size) }}
                      onClick={() => play(item)}
                    >
                      <img src={item.image} alt="" decoding="async" />
                      <PlayMark />
                    </button>
                  );
                })
              )
            )}
          </div>
        </div>
        <div className="bp-stage">
          {/* On that album's page already, it only makes the player small. */}
          <AlbumLink key={song.preview} to={album.to} find={album.find} className="bp-album" title="Go to the album" aria-label="Go to the album" onClick={onClose}>
            {(message) => (
              <>
                <img key={song.image} className={song.image === first ? undefined : "is-new"} src={bigCover(song.image)} alt="" />
                {message && <span className="bp-finding" role="status">{message}</span>}
              </>
            )}
          </AlbumLink>
        </div>
        <div className="bp-deck">
          <Pane className="bp-title">
            <h2 title={song.name}>{shortName(song.name)}</h2>
            <SongArtists key={song.preview} song={song} />
          </Pane>
          <Pane className="bp-side">
            <Volume volume={volume} isMuted={isMuted} />
            <AddButton song={song} />
            <button type="button" aria-label="Up next" title="Up next" aria-expanded={isListed} aria-pressed={isListed} disabled={upNext.length === 0} onClick={() => setList(!hasList)}><Icon name="list" /></button>
            <button type="button" className="bp-close" aria-label="Make the player small" title="Make it small" onClick={onClose}><Icon name="less" /></button>
          </Pane>
          <Pane className="bp-controls">
            <ShuffleButton isShuffled={isShuffled} disabled={queue.length < 3} />
            <button type="button" className="bp-skip" aria-label="Previous song" title="Previous" onClick={() => skip(-1)}><Icon name="back" /></button>
            <PlayButton isPlaying={isPlaying} isLoading={isLoading} />
            <button type="button" className="bp-skip" aria-label="Next song" title="Next" disabled={!hasNext} onClick={() => skip(1)}><Icon name="next" /></button>
            <RepeatButton repeats={repeat} />
          </Pane>
          <Pane className="bp-seek">
            <span aria-hidden="true">{showTime(progress * length)}</span>
            <SeekBar progress={progress} length={length} />
            <span aria-hidden="true">{showTime(length)}</span>
          </Pane>
          <Pane className="bp-full">
            <a href={songLinks(song).bubble.spotify} target="_blank" rel="noreferrer" title="Its album here, or the song on Spotify or Apple Music" aria-haspopup="dialog" onClick={listen}>
              <span className="line">open in</span> <Arrow />
            </a>
          </Pane>
        </div>
      </div>
      {heard && <ListenBubble spot={listening.spot} name={heard.name} song={heard} {...songLinks(heard).bubble} colors={colors} onClose={stopListening} />}
    </section>
  );
}
