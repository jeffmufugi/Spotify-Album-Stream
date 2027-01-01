import { useState } from "react";
import AddButton from "./AddButton";
import AlbumLink from "./AlbumLink";
import { bigCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import { comebacks } from "./charts.json";
import PlayMark from "./PlayMark";
import { toSong } from "./songPool";
import { comebackLine, decadeOf, guessLine } from "./yearWords";
import "./Then.css";
import "./Play.css";

const FEWEST = 3;
const DECADES = [1960, 1970, 1980, 1990, 2000, 2010];
const CHARTS = { "in the US": "US", "in the UK": "UK", worldwide: "global" };
const pageOf = ({ name, artist, artistId }) => ({ song: name, artist, artistId });
// The one most people are playing among the newest comes first.
const lead = comebacks?.slice(0, FEWEST).reduce((most, song) => (song.day > most.day ? song : most), comebacks[0]);
const rounds = lead ? [lead, ...comebacks.filter((song) => song !== lead)].filter(({ year }) => DECADES.includes(decadeOf(year))) : [];

// Hits from years ago that only just reached Spotify's daily charts, found every day (see scripts/comebacks.mjs). One at a
// time, the visitor says which decade it's from, and then sees.
export default function Comebacks({ preview }) {
  const [guesses, setGuesses] = useState([]); // The decade they said for each, in order
  const [at, setAt] = useState(0);
  if (rounds.length < FEWEST) return null;
  const song = rounds[at];
  const guess = guesses[at];
  const isKnown = guess !== undefined;
  const answer = decadeOf(song.year);
  const right = guesses.filter((decade, index) => decade === decadeOf(rounds[index].year)).length;
  const known = preview.from(rounds.slice(0, guesses.length).map(toSong).filter((other) => other.preview)); // Doesn't run into ones they haven't guessed
  const isLast = at === rounds.length - 1;
  const isPlaying = !!song.apple?.preview && preview.url === song.apple.preview;
  const play = (wanted) => preview.from([toSong(wanted)]).toggle(wanted.apple.preview);
  const goOn = () => {
    const next = isLast ? 0 : at + 1;
    if (isLast) setGuesses([]);
    setAt(next);
    if (isPlaying && rounds[next].apple?.preview) play(rounds[next]);
  };
  return (
    <section className="hp-section ap-tracks hp-songs th pl">
      <h2 className="tour-title" data-nav="Comebacks">This old song just charted. How old is it?</h2>
      <div className="th-body">
        <div className="th-lead">
          <AlbumLink find={pageOf(song)} className="th-cover" aria-label={`${song.name}: see the album`}>{() => <img key={song.id} className="pl-in" src={bigCover(song.image)} alt="" loading="lazy" />}</AlbumLink>
          <div className="th-text">
            <p className="ap-kind">Song {at + 1} of {rounds.length}</p>
            <p className="th-name">{song.name}</p>
            <p><ArtistLinks name={song.artist} id={song.artistId} /></p>
            <div className="pl-decades" role="group" aria-label="Which decade is it from?">
              {DECADES.map((decade) => (
                <button
                  key={decade}
                  type="button"
                  disabled={isKnown}
                  className={isKnown ? (decade === answer ? "is-right" : decade === guess ? "is-wrong" : undefined) : undefined}
                  onClick={() => setGuesses([...guesses.slice(0, at), decade])}
                >
                  {String(decade).slice(2)}s
                </button>
              ))}
            </div>
            <div className="pl-told" aria-live="polite">
              {isKnown ? (
                <div key={song.id} className="pl-in">
                  <p className="th-count">{song.year}</p>
                  <p className="th-line"><strong>{guessLine(guess, song.year)}</strong> {comebackLine(song)}</p>
                </div>
              ) : (
                <p className="th-line">Played {song.day.toLocaleString("en-US")} times {song.where} in one day, and it only just made the chart.</p>
              )}
            </div>
            <div className="ap-links">
              {isKnown && <button type="button" className="is-main" onClick={goOn}><span>{isLast ? "play again" : "next song →"}</span></button>}
              {song.apple?.preview && (
                <button type="button" className={isKnown ? undefined : "is-main"} onClick={() => play(song)}>
                  <PlayMark isPlaying={isPlaying} /> <span>{isPlaying ? "pause" : "hear it"}</span>
                </button>
              )}
              {isKnown && <AddButton song={toSong(song)} label />}
            </div>
          </div>
        </div>
        <div>
          <p className="pl-score">{guesses.length === 0 ? "Guess them all to fill the wall" : `${right} of ${guesses.length} right`}</p>
          <ol className="pl-wall">
            {rounds.map((other, index) => {
              if (guesses[index] === undefined) return <li key={other.id} className={index === at ? "is-now" : undefined}><span aria-label={`Song ${index + 1}, not guessed yet`}>?</span></li>;
              const url = other.apple?.preview;
              const isRight = guesses[index] === decadeOf(other.year);
              return (
                <li key={other.id} className="pl-in">
                  <button type="button" disabled={!url} title={`${other.name} · ${other.artist}`} aria-label={`${preview.url === url ? "Pause" : "Play"} ${other.name} from ${other.year}, ${isRight ? "guessed right" : "guessed wrong"}`} onClick={() => known.toggle(url)}>
                    <img src={bigCover(other.image)} alt="" loading="lazy" decoding="async" />
                    <span className={isRight ? "is-right" : undefined}>{other.year}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="th-from">Songs from Billboard&apos;s yearly top 100s that only just reached Spotify&apos;s daily top 200: {[...new Set(rounds.map(({ where }) => CHARTS[where]))].join(", ")}. Days counted by Kworb.</p>
        </div>
      </div>
    </section>
  );
}
