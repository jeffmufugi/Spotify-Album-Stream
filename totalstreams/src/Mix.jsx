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
import useDiscoverMix from "./useDiscoverMix";
import useSwipe from "./useSwipe";
import "./Play.css";

const FAR = 90; // How far a card is dragged to count
const QUICK = 0.5; // Or how fast it's flicked, in pixels per millisecond
const SHOWN = 8; // Of the ones heard so far

// Songs by artists who are new to the visitor (see useDiscoverMix.js), heard before they know who it is: the cover is a
// blur, and the player keeps quiet too. They keep it or pass, by swiping the card or with the buttons, and then find out.
export default function Mix({ preview }) {
  const [isUsed, setUsed] = useState(false);
  const { songs, isPersonal, hasArtists } = useDiscoverMix(isUsed);
  const { playlists } = usePlaylists();
  const [at, setAt] = useState(0);
  const [heard, setHeard] = useState([]); // { song, isKept }, the newest first
  const [drag, setDrag] = useState(0);
  const main = useRef(null);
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
      <div className="pl-side">
        <div>
          <p className="ap-kind">{isPersonal ? "In your lane" : "New to you"}</p>
          <h2 className="tour-title">Hear it before you know who it is</h2>
        </div>
        <div className="pl-answer" aria-live="polite">
          {verdict ? (
            <div key={song.id} className="pl-in">
              <p className="pl-small">{verdict.isKept ? "You kept" : "You passed on"}</p>
              <p className="th-name">{song.name}</p>
              <p><ArtistLinks name={song.artist} id={song.artistId} /></p>
              <p className="pl-small pl-gap">{song.streams ? `${song.streams.toLocaleString("en-US")} streams` : song.year}</p>
              {isPersonal && <p className="pl-small">{song.reason}</p>}
            </div>
          ) : (
            <p className="pl-line">Listen, then swipe right to keep it or left to pass. Only then do you see who it was.</p>
          )}
        </div>
        <div>
          <div className="hp-mix-progress" style={{ transform: `scaleX(${isPlaying ? preview.progress : 0})` }} />
          <div className="ap-links">
            <button ref={main} type="button" className="is-main" onClick={() => (verdict ? goOn() : play(song, true))}>
              {!verdict && <PlayMark isPlaying={isPlaying} />}
              <span>{verdict ? "next song →" : isPlaying ? "pause" : "play"}</span>
            </button>
            {!verdict && <button type="button" onClick={() => decide(false)}><span>← pass</span></button>}
            {!verdict && <button type="button" onClick={() => decide(true)}><span>keep →</span></button>}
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
      </div>

      <div className="pl-deck">
        <div className="pl-card is-under" aria-hidden="true"><img src={tinyCover(next.image)} alt="" draggable="false" /></div>
        <div
          key={`${at} ${song.id}`}
          className={`pl-card ${verdict ? "is-known" : ""} ${drag ? "is-held" : ""}`}
          style={drag ? { transform: `translateX(${drag}px) rotate(${drag / 28}deg)` } : undefined}
          {...swipe}
          onClick={() => (verdict ? goOn() : play(song, true))}
        >
          <img src={tinyCover(song.image)} alt="" draggable="false" />
          {verdict && <img className="pl-clear" src={bigCover(song.image)} alt={`${song.name} by ${song.artist}`} draggable="false" />}
          {!verdict && !leaning && !isPlaying && <span className="pl-big" aria-hidden="true"><PlayMark isPlaying={false} /></span>}
          {leaning && <span className={`pl-stamp is-${leaning}`}>{leaning}</span>}
        </div>
      </div>
    </section>
  );
}
