import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AddButton from "./AddButton";
import { bigCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import { mix, topSongs, trending, trendingSongs, updated } from "./charts.json";
import { BILLION, racesOf, sayMark, streamsNow } from "./milestones";
import PlayMark from "./PlayMark";
import PreviewButton from "./PreviewButton";
import { toSong } from "./songPool";
import useNear from "./useNear";
import "./Race.css";

const songs = [...new Map([...mix, ...topSongs, ...trending.map(({ song }) => song), ...trendingSongs].map((song) => [song.id, song])).values()];
const MORE = 6;
const FEWEST = 3;
const TICK = 100;

const showDate = (at) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
// Guests make some names too long for a list, and the artists are under them anyway.
const shorter = (name) => name.replace(/\s*[([](feat|with|from)\b.*$/i, "");
const wait = ({ days }) => (days === 0 ? "any moment now" : days === 1 ? "about a day" : `about ${days} days`);

// Goes up as the song is played, at the latest day's pace. It stands still out of sight, or for those who want less motion.
const Ticker = ({ race }) => {
  const [now, setNow] = useState(Date.now);
  const [ref, isNear] = useNear(race.id);
  useEffect(() => {
    if (!isNear || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => !document.hidden && setNow(Date.now()), TICK);
    return () => clearInterval(timer);
  }, [isNear]);
  return <p ref={ref} className="ms-count">{streamsNow(race, updated, now).toLocaleString("en-US")}</p>;
};

// The next song to pass a billion streams, counting up, then the others about to pass a big number.
export default function Race({ daily, preview }) {
  const races = racesOf(songs, daily, updated);
  if (races.length < FEWEST) return null;
  const lead = races.find(({ mark }) => mark >= BILLION) ?? races[0];
  const others = races.filter((race) => race !== lead).slice(0, MORE);
  const player = preview.from([lead, ...others].filter(({ apple }) => apple?.preview).map(toSong));
  const song = toSong(lead);
  const isPlaying = !!song.preview && preview.url === song.preview;

  return (
    <section className="hp-section ap-tracks hp-songs ms">
      <h2 className="tour-title" data-nav="Race">Race to {sayMark(lead.mark)}</h2>
      <p className="ap-hint">Estimates, at each song&apos;s pace on Spotify in the past day</p>
      <div className="ms-body">
        <div className="ms-lead">
          <Link to={`/album?id=${lead.albumId}`} className="ms-cover" aria-label={`${lead.name}: see the album`}><img src={bigCover(lead.image)} alt="" loading="lazy" /></Link>
          <div className="ms-text">
            <p className="ms-name">{shorter(lead.name)}</p>
            <p><ArtistLinks artists={lead.artists?.slice(0, 3)} name={lead.artist} id={lead.artistId} /></p>
            <Ticker race={lead} />
            <div className="ms-bar"><span style={{ width: `${(streamsNow(lead, updated) / lead.mark) * 100}%` }} /></div>
            <p>{wait(lead)} to go{lead.days > 0 && `, around ${showDate(lead.at)}`}</p>
            <div className="ap-links">
              {song.preview && (
                <button type="button" className="is-main" onClick={() => player.toggle(song.preview)}>
                  <PlayMark isPlaying={isPlaying} /> <span>{isPlaying ? "pause" : "play it"}</span>
                </button>
              )}
              <AddButton song={song} label />
            </div>
          </div>
        </div>
        <ol className="is-single">
          {others.map((race, index) => (
            <li key={race.id} className="ap-track">
              {race.apple?.preview ? <PreviewButton number={String(index + 1).padStart(2, "0")} name={race.name} url={race.apple.preview} preview={player} /> : <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>}
              <div className="ap-row">
                <img src={race.image} alt="" width="40" height="40" loading="lazy" decoding="async" />
                <span className="ap-name">
                  <Link to={`/album?id=${race.albumId}`} className="ap-open line">{shorter(race.name)}</Link>
                  <ArtistLinks artists={race.artists?.slice(0, 3)} name={race.artist} id={race.artistId} />
                </span>
                <span className="ms-mark"><strong>{sayMark(race.mark)}</strong>{wait(race)}</span>
              </div>
              <AddButton song={toSong(race)} className="hp-icon" />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
