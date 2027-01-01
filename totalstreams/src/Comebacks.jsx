import { useState } from "react";
import AddButton from "./AddButton";
import AlbumLink from "./AlbumLink";
import { bigCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import { comebacks } from "./charts.json";
import PlayMark from "./PlayMark";
import { RateSong } from "./RateLine";
import { shortName } from "./songNames";
import { toSong } from "./songPool";
import { comebackLine, decadeOf, guessLine } from "./yearWords";
import "./Play.css";

const FEWEST = 3;
const DECADES = [1960, 1970, 1980, 1990, 2000, 2010];
const CHARTS = { "in the US": "US", "in the UK": "UK", worldwide: "global" };
const placeOf = (year) => (year - DECADES[0]) / (10 * DECADES.length); // Along the line of decades, from 0 to 1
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
    <section className="hp-section ap-tracks hp-songs pl pl-old">
      <div className="pl-top">
        <div>
          <p className="ap-kind">Just charted</p>
          <h2 className="tour-title" data-nav="Comebacks">How old is this song?</h2>
        </div>
        <p className="pl-line">A hit from years ago that only just reached Spotify&apos;s daily top 200. Pick the decade it&apos;s from.</p>
      </div>
      <div className={`pl-quiz ${isKnown ? "is-known" : ""}`}>
        <button type="button" className="pl-cover" disabled={!song.apple?.preview} aria-label={`${isPlaying ? "Pause" : "Play"} ${song.name}`} onClick={() => play(song)}>
          <img key={song.id} className="pl-in" src={bigCover(song.image)} alt="" loading="lazy" />
          {song.apple?.preview && <span className="pl-big" aria-hidden="true"><PlayMark isPlaying={isPlaying} /></span>}
        </button>
        <div key={`name ${song.id}`} className="pl-song pl-in">
          <p className="pl-small">{at + 1} of {rounds.length}{guesses.length > 0 && ` · ${right} right`}</p>
          <p className="pl-name" style={{ "--letters": shortName(song.name).length }}><AlbumLink find={pageOf(song)}>{() => <span className="line">{shortName(song.name)}</span>}</AlbumLink></p>
          <p className="pl-by"><ArtistLinks name={song.artist} id={song.artistId} /></p>
        </div>
        <div className="pl-told">
          <div key={`${song.id} ${isKnown}`} className="pl-in" aria-live="polite">
            <p className="pl-verdict">{isKnown ? guessLine(guess, song.year) : `Played ${song.day.toLocaleString("en-US")} times in a day`}</p>
            <p>{isKnown ? comebackLine(song) : `That's ${song.where}, and it only just made the chart.`}</p>
          </div>
          <div className="pl-rate">{isKnown && <RateSong key={song.id} song={song} isWanted />}</div>
          <div className="ap-links">
            {isKnown && <button type="button" className="is-main" onClick={goOn}><span>{isLast ? "play again" : "next song →"}</span></button>}
            <AddButton song={toSong(song)} label="library" />
          </div>
        </div>
        <div className="pl-time" role="group" aria-label="Which decade is it from?">
          {DECADES.map((decade) => {
            const isRight = isKnown && decade === answer;
            return (
              <button
                key={decade}
                type="button"
                disabled={isKnown}
                className={isRight ? "is-right" : decade === guess ? "is-wrong" : undefined}
                onClick={() => setGuesses([...guesses.slice(0, at), decade])}
              >
                {isRight ? song.year : `${String(decade).slice(2)}s`}
              </button>
            );
          })}
          {/* From their guess to the year it was */}
          {isKnown && <span className="pl-gap-line" aria-hidden="true" style={{ "--from": placeOf(guess + 5), "--to": placeOf(song.year + 0.5) }} />}
        </div>
      </div>
      <p className="pl-small pl-from">Songs from Billboard&apos;s yearly top 100s. Spotify charts: {[...new Set(rounds.map(({ where }) => CHARTS[where]))].join(", ")}. Days counted by Kworb.</p>
    </section>
  );
}
