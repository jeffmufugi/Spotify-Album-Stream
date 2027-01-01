import { useState } from "react";
import { Link } from "react-router-dom";
import AddButton from "./AddButton";
import AlbumLink from "./AlbumLink";
import { bigCover } from "./api";
import Arrow from "./Arrow";
import ArtistLinks from "./ArtistLinks";
import { shortCount } from "./shortCount";
import { rememberHeard } from "./laneHeard";
import PlayMark from "./PlayMark";
import { RateSong } from "./RateLine";
import { shortName } from "./songNames";
import useDiscoverMix from "./useDiscoverMix";
import "./NewToYou.css";

const MANY = 4;
const pageOf = ({ name, artist, artistId, albumId, album }) => ({ song: name, artist, artistId, albumId, album });

// A few songs by artists who are new to the visitor (see useDiscoverMix.js), each with why it's here.
export default function NewToYou({ preview }) {
  const [isUsed, setUsed] = useState(false);
  const { songs, isPersonal, hasArtists } = useDiscoverMix(isUsed);
  const [at, setAt] = useState(0);
  const shown = Array.from({ length: Math.min(MANY, songs.length) }, (_, index) => songs[(at + index) % songs.length]);
  const player = preview.from(shown);
  const play = (song) => {
    setUsed(true);
    rememberHeard(song);
    player.toggle(song.preview);
  };
  const goOn = () => {
    setUsed(true);
    shown.forEach(rememberHeard); // So they don't come back next time
    setAt((at + MANY) % songs.length);
  };
  return (
    <section className="hp-section nt">
      <div className="nt-top">
        <h2 className="tour-title" data-nav="New to you">New to you</h2>
        <p>
          {isPersonal || hasArtists ? "By artists you don't follow yet, close to the ones you do." : <Link to="/you"><span className="line">Pick artists you like, and these will follow</span> <Arrow /></Link>}
        </p>
      </div>
      <ul className="nt-songs" aria-live="polite">
        {shown.map((song) => {
          const isOn = preview.url === song.preview;
          return (
            <li key={song.id}>
              <button type="button" className={`nt-cover ${isOn ? "is-on" : ""}`} aria-label={`${isOn ? "Pause" : "Play"} ${song.name} by ${song.artist}`} onClick={() => play(song)}>
                <img src={bigCover(song.image)} alt="" loading="lazy" decoding="async" />
                <span className="nt-play" aria-hidden="true"><PlayMark isPlaying={isOn} /></span>
                {isOn && <span className="nt-along" style={{ transform: `scaleX(${preview.progress})` }} />}
              </button>
              <p className="nt-why">{isPersonal ? song.reason : song.streams ? `${shortCount(song.streams)} streams` : song.year}</p>
              <p className="nt-name"><AlbumLink find={pageOf(song)}>{(message) => <span className="line">{message ?? shortName(song.name)}</span>}</AlbumLink></p>
              <p className="nt-by"><ArtistLinks name={song.artist} id={song.artistId} /></p>
              <div className="nt-do">
                <RateSong song={song} label="rate it" onRate={() => setUsed(true)} />
                <AddButton song={song} className="hp-icon" onAdd={() => setUsed(true)} />
              </div>
            </li>
          );
        })}
      </ul>
      {songs.length > MANY && <div className="ap-links"><button type="button" onClick={goOn}><span>four more →</span></button></div>}
    </section>
  );
}
