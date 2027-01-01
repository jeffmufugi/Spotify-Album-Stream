import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { bigCover, tinyCover } from "./api";
import Arrow from "./Arrow";
import ArtistLinks from "./ArtistLinks";
import { countSection } from "./count";
import FollowButton from "./FollowButton";
import { rememberHeard } from "./laneHeard";
import { keepSecret } from "./player";
import { addSong, hasSong, removeSong, usePlaylists } from "./playlistStore";
import PlayMark from "./PlayMark";
import { shortName } from "./songNames";
import useDiscoverMix from "./useDiscoverMix";
import useSwipe from "./useSwipe";
import "./Play.css";

const FAR = 90; // How far a card is dragged to count
const QUICK = 0.5; // Or how fast it's flicked, in pixels per millisecond
const SHOWN = 8; // Of the ones heard so far

// Songs by artists who are new to the visitor (see useDiscoverMix.js), heard before they know who it is: the cover is a
// blur, and the player keeps quiet too. They keep it or pass, by swiping the card or picking a side of the stage, and then it turns over.
export default function Mix({ preview }) {
  const [isUsed, setUsed] = useState(false);
  const { songs, isPersonal, hasArtists } = useDiscoverMix(isUsed);
  const { playlists } = usePlaylists();
  const [at, setAt] = useState(0);
  const [heard, setHeard] = useState([]); // { song, isKept }, the newest first
  const [drag, setDrag] = useState(0);
  const main = useRef(null);
  const onRight = useRef(null);
  const song = songs[at % songs.length];
  const next = songs[(at + 1) % songs.length];
  const verdict = heard[0]?.song.id === song.id ? heard[0] : null;
  const isPlaying = preview.url === song.preview;
  const savedIn = playlists.find((playlist) => hasSong(playlist, song.id));

  // Anywhere else on the page, or later, the song is no secret.
  useEffect(() => () => keepSecret(null), []);

  const play = (wanted, isSecret) => {
    setUsed(true);
    keepSecret(isSecret ? wanted.preview : null);
    preview.from([wanted]).toggle(wanted.preview);
  };
  const decide = (isKept) => {
    setUsed(true);
    countSection("used", "lane"); // A swipe isn't a click
    rememberHeard(song);
    keepSecret(null);
    if (isKept) {
      const { id, name, artist, artistId, albumId, album, image, streams, apple } = song;
      addSong({ id, name, artist, artistId, albumId, album, image, streams, apple, preview: song.preview });
    }
    setHeard([{ song, isKept }, ...heard.filter((other) => other.song.id !== song.id)]);
    onRight.current?.focus({ preventScroll: true }); // The pass button goes away
  };
  const goOn = () => {
    setAt(at + 1);
    play(next, true);
    main.current?.focus({ preventScroll: true });
  };
  const swipe = useSwipe({
    withMouse: true,
    onMove: setDrag,
    onEnd: (x, speed) => {
      setDrag(0);
      if (Math.abs(x) < FAR && !(Math.abs(speed) > QUICK && Math.sign(speed) === Math.sign(x))) return;
      if (verdict) goOn();
      else decide(x > 0);
    },
  });
  const leaning = verdict || Math.abs(drag) < 20 ? null : drag > 0 ? "keep" : "pass";
  const kept = heard.filter(({ isKept }) => isKept).length;

  return (
    <section className="hp-section pl pl-blind" data-nav="In your lane">
      <div className="pl-top">
        <div>
          <p className="ap-kind">{isPersonal ? "In your lane" : "New to you"}</p>
          <h2 className="tour-title">Who is this?</h2>
        </div>
        <p className="pl-line">Hear it first. Swipe the card, or pick a side, and only then do you see who it was.</p>
      </div>

      <div className={`pl-stage ${verdict ? "is-known" : ""}`}>
        <img className="pl-light" key={song.id} src={tinyCover(song.image)} alt="" draggable="false" />
        {verdict ? (
          <div key={`who ${song.id}`} className="pl-who pl-in" aria-live="polite">
            <p>{verdict.isKept ? "You kept" : "You passed on"}</p>
            <p className="pl-name">{shortName(song.name)}</p>
            <p className="pl-by"><ArtistLinks name={song.artist} id={song.artistId} /></p>
            <p>{song.streams ? `${song.streams.toLocaleString("en-US")} streams` : song.year}</p>
            {isPersonal && <p>{song.reason}</p>}
          </div>
        ) : (
          <button type="button" className={`pl-half is-pass ${leaning === "pass" ? "is-near" : ""}`} onClick={() => decide(false)}><span aria-hidden="true">←</span>pass</button>
        )}
        <div
          key={`${at} ${song.id}`}
          className={`pl-card ${verdict ? "is-known" : ""} ${drag ? "is-held" : ""}`}
          style={drag ? { transform: `translateX(${drag}px) rotate(${drag / 28}deg)` } : undefined}
          {...swipe}
          onClick={() => (verdict ? goOn() : play(song, true))}
        >
          <div className="pl-turn">
            <div className={`pl-face ${isPlaying ? "is-playing" : ""}`}>
              <img src={tinyCover(song.image)} alt="" draggable="false" />
              <span aria-hidden="true">?</span>
              {!isPlaying && <p aria-hidden="true">tap to hear it</p>}
            </div>
            <div className="pl-face is-back">{verdict && <img src={bigCover(song.image)} alt={`${song.name} by ${song.artist}`} draggable="false" />}</div>
          </div>
        </div>
        {/* Keep turns into next, so a double click doesn't skip who it was */}
        <button
          ref={onRight}
          type="button"
          className={`pl-half ${verdict ? "is-next" : "is-keep"} ${leaning === "keep" ? "is-near" : ""}`}
          onClick={({ detail }) => (!verdict ? decide(true) : detail < 2 && goOn())}
        >
          <span aria-hidden="true">→</span>{verdict ? "next" : "keep"}
        </button>
      </div>
      <div className="hp-mix-progress" style={{ transform: `scaleX(${isPlaying ? preview.progress : 0})` }} />

      <div className="pl-below">
        <div className="ap-links">
          <button ref={main} type="button" className="is-main" onClick={() => play(song, !verdict)}>
            <PlayMark isPlaying={isPlaying} /><span>{isPlaying ? "pause" : "play"}</span>
          </button>
          {verdict && savedIn && <button type="button" onClick={() => removeSong(savedIn.id, song.id)}><span>take it out</span></button>}
          {verdict && song.by && <FollowButton key={song.by.id} artist={song.by} />}
        </div>
        {heard.length > 0 ? (
          <div className="pl-heard">
            <ul aria-label="Songs you heard">
              {heard.slice(0, SHOWN).map(({ song: other, isKept }) => (
                <li key={other.id} className={isKept ? "is-kept" : undefined} title={`${other.name} · ${other.artist}`}><img src={tinyCover(other.image)} alt={`${other.name} by ${other.artist}, ${isKept ? "kept" : "passed"}`} width="36" height="36" /></li>
              ))}
            </ul>
            {kept > 0 && <Link to="/playlists"><span className="line">{kept} kept, in your playlist</span> <Arrow /></Link>}
          </div>
        ) : (
          !hasArtists && <p className="hp-mix-hint"><Link to="/you"><span className="line">pick artists you like, to hear more like them</span> <Arrow /></Link></p>
        )}
      </div>
    </section>
  );
}
