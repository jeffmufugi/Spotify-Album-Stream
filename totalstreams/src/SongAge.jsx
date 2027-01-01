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
import "./SongAge.css";

const NEWEST = 3;
const DECADES = [1960, 1970, 1980, 1990, 2000, 2010];
const placeOf = (year) => (year - DECADES[0]) / (10 * DECADES.length); // Along the line of decades, from 0 to 1
const pageOf = ({ name, artist, artistId }) => ({ song: name, artist, artistId });
// Hits from years ago that only just reached Spotify's daily charts, found every day (see scripts/comebacks.mjs). The one most
// people are playing among the newest comes first.
const lead = comebacks?.slice(0, NEWEST).reduce((most, song) => (song.day > most.day ? song : most), comebacks[0]);
export const ages = lead ? [lead, ...comebacks.filter((song) => song !== lead)].filter(({ year }) => DECADES.includes(decadeOf(year))) : [];

// One of the questions in "The year in numbers": the visitor says which decade the song is from, on a line that runs through all of
// them, and then sees the year. `onward` is the button to the next question.
export default function SongAge({ song, guess, onGuess, preview, onward }) {
  const isKnown = guess !== undefined;
  const isPlaying = !!song.apple?.preview && preview.url === song.apple.preview;
  return (
    <>
      <div className="age">
        <button type="button" className="age-cover" disabled={!song.apple?.preview} aria-label={`${isPlaying ? "Pause" : "Play"} ${song.name}`} onClick={() => preview.from([toSong(song)]).toggle(song.apple.preview)}>
          <img src={bigCover(song.image)} alt="" loading="lazy" />
          {song.apple?.preview && <span className="age-play" aria-hidden="true"><PlayMark isPlaying={isPlaying} /></span>}
        </button>
        <div className="age-song">
          <p className="age-name"><AlbumLink find={pageOf(song)}>{(message) => <span className="line">{message ?? shortName(song.name)}</span>}</AlbumLink></p>
          <p><ArtistLinks name={song.artist} id={song.artistId} /></p>
        </div>
        <div className="age-line" role="group" aria-label="Which decade is it from?">
          {DECADES.map((decade) => (
            <button key={decade} type="button" disabled={isKnown} className={decade === guess ? "is-guess" : undefined} onClick={() => onGuess(decade)}>{decade}s</button>
          ))}
          {/* From their guess to the year it was */}
          {isKnown && <span className="age-gap" aria-hidden="true" style={{ "--from": placeOf(guess + 5), "--to": placeOf(song.year + 0.5) }}><span>{song.year}</span></span>}
        </div>
        <div className="age-told">
          <div key={String(isKnown)} className="pl-in" aria-live="polite">
            <p className="pl-verdict">{isKnown ? guessLine(guess, song.year) : "Pick its decade."}</p>
            <p>{isKnown ? comebackLine(song) : `An old hit that only just reached Spotify's daily top 200 ${song.where}, with ${song.day.toLocaleString("en-US")} plays in a day.`}</p>
          </div>
          {isKnown && <RateSong song={song} isWanted />}
          <div className="ap-links">
            {isKnown && onward}
            <AddButton song={toSong(song)} label="library" />
          </div>
        </div>
      </div>
      <p className="pl-small pl-from">From Billboard&apos;s yearly top 100s. Days on Spotify&apos;s charts counted by Kworb.</p>
    </>
  );
}
