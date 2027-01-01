import { useState } from "react";
import AddButton from "./AddButton";
import { bigCover, heroCover } from "./api";
import { chartYear } from "./charts.json";
import PlayMark from "./PlayMark";
import RateLine, { RateSong } from "./RateLine";
import ShareFact from "./ShareFact";
import { toSong } from "./songPool";
import SongAge, { ages } from "./SongAge";
import { questionsOf, sayFact, sayGuess } from "./yearFacts";
import { decadeOf } from "./yearWords";
import "./Play.css";
import "./YearNumbers.css";

const AGE = { key: "age", ask: () => "How old is this song?" };
const asked = questionsOf(chartYear);
// A song's age comes second, between the ones with five pictures.
const questions = asked.length > 0 && ages.length > 0 ? [asked[0], AGE, ...asked.slice(1)] : asked;
const WIDE = 0.45; // Of the strip. A picture that grows past this needs a bigger file
const shuffle = (list) => list.map((item) => [Math.random(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);
const day = (date) => new Date(date).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });

// What the year did on the US charts, one question at a time (see scripts/chart-year.mjs). The visitor picks one of five pictures,
// and then each grows to its real share of the strip.
export default function YearNumbers({ preview }) {
  const [at, setAt] = useState(0);
  const [lists, setLists] = useState(() => questions.map(({ list = [] }) => shuffle(list)));
  const [guesses, setGuesses] = useState([]);
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState(null); // The one they're reading about, once they've guessed
  if (questions.length === 0) return null;
  const question = questions[at];
  const five = lists[at];
  const guess = guesses[at];
  const isKnown = guess !== undefined;
  const old = ages[round % ages.length]; // Another song each time around
  const right = guesses.filter((one, index) => (questions[index] === AGE ? one === decadeOf(old.year) : one === questions[index].list[0])).length;
  const isLast = at === questions.length - 1;
  const goOn = () => {
    setOpen(null);
    setAt(isLast ? 0 : at + 1);
    if (!isLast) return;
    setGuesses([]);
    setRound(round + 1);
    setLists(questions.map(({ list = [] }) => shuffle(list)));
  };
  const top = (
    <div className="pl-top">
      <div>
        <p className="ap-kind">{chartYear.year} in numbers</p>
        <h2 className="tour-title" data-nav="The year">{question.ask()}</h2>
      </div>
      <p className="pl-small">{at + 1} of {questions.length}{guesses.length > 0 && ` · ${right} right`}</p>
    </div>
  );
  const onward = <button type="button" className="is-main" onClick={goOn}><span>{isLast ? "play again" : "next one →"}</span></button>;
  if (question === AGE) {
    return (
      <section className="hp-section ap-tracks pl yn">
        {top}
        <SongAge key={old.id} song={old} guess={guess} onGuess={(decade) => setGuesses([...guesses, decade])} preview={preview} onward={onward} />
      </section>
    );
  }

  const item = open ?? question.list[0];
  const { song } = item;
  const total = question.list.reduce((sum, one) => sum + one[question.by], 0);
  const isPlaying = !!song?.apple?.preview && preview.url === song.apple.preview;
  const tap = (one) => (isKnown ? setOpen(one) : setGuesses([...guesses, one]));
  return (
    <section className="hp-section ap-tracks pl yn">
      {top}
      <div key={question.key} className={`yn-five ${isKnown ? "is-known" : ""}`} role="group" aria-label={question.ask()}>
        {five.map((one) => {
          const share = one[question.by] / total;
          const isFirst = one === question.list[0];
          return (
            <button
              key={`${one.name} ${one.artist}`}
              type="button"
              style={{ "--share": share, "--letters": question.show(one).length }}
              className={`${isFirst ? "is-first" : ""} ${one === guess ? "is-guess" : ""}`}
              aria-pressed={isKnown ? one === item : undefined}
              onClick={() => tap(one)}
            >
              <img src={(isKnown && share > WIDE ? heroCover : bigCover)(one.image)} alt="" loading="lazy" draggable="false" />
              <span className="yn-words">
                {isKnown && one === guess && <span className="yn-said">{isFirst ? "you got it" : "your guess"}</span>}
                {isKnown && <strong className="yn-number">{question.show(one)}{question.label && <small>{question.label(one)}</small>}</strong>}
                <span className="yn-name">{one.name ?? one.artist}</span>
                {one.name && <span className="yn-by">{one.artist}</span>}
              </span>
            </button>
          );
        })}
      </div>
      <div className="yn-told">
        <div key={`${question.key} ${isKnown} ${item.name ?? item.artist}`} className="pl-in" aria-live="polite">
          <p className="pl-verdict">{isKnown ? sayGuess(question, guess) : "Tap your guess."}</p>
          <p>{isKnown ? sayFact(question, item, chartYear.year) : "Then every picture grows to its real number."}</p>
        </div>
        {isKnown && (
          <div key={`do ${question.key} ${item.name ?? item.artist}`} className="yn-do pl-in">
            {item.albumId ? <RateLine album={item} name={item.name} /> : song && <RateSong song={song} isWanted />}
            {song && (
              <div className="yn-song">
                {song.apple?.preview && (
                  <button type="button" className="yn-play" aria-label={`${isPlaying ? "Pause" : "Play"} ${song.name}`} onClick={() => preview.from([toSong(song)]).toggle(song.apple.preview)}>
                    <PlayMark isPlaying={isPlaying} />
                    <span className="line">{song.name}</span>
                  </button>
                )}
                <AddButton song={toSong(song)} label="library" />
              </div>
            )}
          </div>
        )}
        <div className="ap-links">
          {isKnown && onward}
          {isKnown && <ShareFact key={`${question.key} ${item.name ?? item.artist}`} question={question} item={item} year={chartYear.year} />}
        </div>
      </div>
      <p className="pl-small pl-from">From Billboard&apos;s US charts up to {day(chartYear.through)}, by way of Wikipedia. First weeks are of albums that reached No. 1.</p>
    </section>
  );
}
