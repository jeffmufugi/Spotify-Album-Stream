import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { largeCover, tinyCover } from "./api";
import Arrow from "./Arrow";
import { updated } from "./charts.json";
import FlipNumber from "./FlipNumber";
import Footer from "./Footer";
import GameCard from "./GameCard";
import MenuBar from "./Menu";
import PlayMark from "./PlayMark";
import { pool } from "./songPool";
import { ROUNDS, finishEndless, gameNumber, isRight, makeNext, openDaily, pickDaily, resultsOf, streakOf, today, useDaily, useRecord } from "./streamGame";
import useArtColors from "./useArtColors";
import usePreview from "./usePreview";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
import "./Playlists.css";
import "./Game.css";

const LOOK = 2800; // How long the answer stays up
const countedOn = new Date(updated).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const preload = (pair) => pair?.forEach(({ image }) => (new Image().src = largeCover(image)));

const Song = ({ song, side, picked, wins, preview, onPick }) => {
  const isPlaying = preview.url === song.preview;
  const isDone = picked !== null;
  return (
    <div className={`gm-song ${isDone ? (wins ? "is-winner" : "is-loser") : ""} ${picked === side ? "is-picked" : ""}`}>
      <button type="button" className="gm-pick" disabled={isDone} aria-label={`${song.name} by ${song.artist}`} onClick={() => onPick(side)}>
        <img src={largeCover(song.image)} alt="" />
      </button>
      <div className="gm-text">
        <p className="gm-number">{isDone && <FlipNumber value={song.streams} />}</p>
        <p className="gm-name">{song.name}</p>
        <p className="gm-artist">{song.artist}</p>
      </div>
      <button type="button" className="gm-play" aria-label={`${isPlaying ? "Pause" : "Play"} ${song.name}`} onClick={() => preview.toggle(song.preview)}>
        <PlayMark isPlaying={isPlaying} />
      </button>
    </div>
  );
};

// One matchup. After a pick both numbers flip up, and it moves on by itself or with "next".
const Matchup = ({ pair, onPick, onNext }) => {
  const [picked, setPicked] = useState(null);
  const preview = usePreview();
  const colors = [useArtColors(tinyCover(pair[0].image)), useArtColors(tinyCover(pair[1].image))];
  const isCorrect = picked !== null && isRight(pair, picked);
  const pick = (side) => {
    if (picked !== null) return;
    setPicked(side);
    onPick(side);
  };

  const latest = useRef({});
  useEffect(() => {
    latest.current = { pick, onNext };
  });
  useEffect(() => {
    if (picked === null) return;
    const timer = setTimeout(() => latest.current.onNext(), LOOK);
    return () => clearTimeout(timer);
  }, [picked]);
  useEffect(() => {
    const press = (event) => {
      const side = { ArrowLeft: 0, ArrowRight: 1 }[event.key];
      if (side === undefined || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      latest.current.pick(side);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);

  return (
    <>
      {colors[0] && <div className="gm-glow" style={{ "--art-1": colors[0][0], "--art-2": colors[0][1] }} />}
      {colors[1] && <div className="gm-glow is-right" style={{ "--art-1": colors[1][0], "--art-2": colors[1][1] }} />}
      <div className="gm-board">
        {pair.map((song, side) => (
          <Song key={song.id} song={song} side={side} picked={picked} wins={isRight(pair, side)} preview={preview.from(pair)} onPick={pick} />
        ))}
        <span className={`gm-badge ${picked === null ? "" : isCorrect ? "is-right" : "is-wrong"}`} role="status">
          {picked === null ? (
            <span className="txtx1 is-plain">or</span>
          ) : (
            <svg viewBox="0 0 24 24" role="img" aria-label={isCorrect ? "Right" : "Wrong"}><path d={isCorrect ? "M5 12.5l4.5 4.5L19 7.5" : "M6.5 6.5l11 11M17.5 6.5l-11 11"} /></svg>
          )}
        </span>
      </div>
      <div className="gm-foot">
        {picked === null ? (
          <p>Tap the song with more streams. Play them if it helps.</p>
        ) : (
          <button type="button" className="gm-next" style={{ "--look": `${LOOK}ms` }} onClick={onNext}><span>next</span> <Arrow /></button>
        )}
      </div>
    </>
  );
};

const Heading = ({ kind, title, mode, onMode }) => (
  <header className="gm-head">
    <div>
      <p className="ap-kind">{kind}</p>
      <h1 className="ap-title">{title}</h1>
    </div>
    <div className="gm-modes" role="group" aria-label="Game">
      {["daily", "endless"].map((name) => (
        <button key={name} type="button" aria-pressed={name === mode} onClick={() => onMode(name)}><span className="line">{name}</span></button>
      ))}
    </div>
  </header>
);

// The matchups again, each song leading to its album.
const Recap = ({ pairs, results }) => (
  <section className="hp-section gm-recap">
    <h2>The answers:</h2>
    <ol>
      {pairs.map((pair, round) => (
        <li key={pair[0].id}>
          <span className={results[round] ? "gm-mark" : "gm-mark is-wrong"}>{results[round] ? "✓" : "✕"}<span className="pl-heading">{results[round] ? "Right" : "Wrong"}</span></span>
          {pair.toSorted((a, b) => b.streams - a.streams).map((song, place) => (
            <Link key={song.id} to={`/album?id=${song.albumId}`}>
              <img src={song.image} alt="" width="40" height="40" loading="lazy" />
              <span className="ap-name"><span className="line">{song.name}</span><span className="ap-by">{song.artist}</span></span>
              <span className={place === 0 ? "ap-streams" : "gm-less"}>{song.streams.toLocaleString("en-US")}</span>
            </Link>
          ))}
        </li>
      ))}
    </ol>
  </section>
);

const Stats = ({ items }) => (
  <dl className="gm-stats">
    {items.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
  </dl>
);

// Until midnight in New York, when the next daily game starts.
const useCountdown = () => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(timer);
  }, []);
  const [hours, minutes] = new Date(now).toLocaleTimeString("en-GB", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit" }).split(":").map(Number);
  const left = 24 * 60 - hours * 60 - minutes;
  return left >= 60 ? `${Math.floor(left / 60)}h ${left % 60}m` : `${left}m`;
};

const praise = (score) => (score === ROUNDS ? "Perfect" : score >= 8 ? "You know your music" : score >= 5 ? "Not bad" : "Tomorrow's yours");

const DailyResult = ({ game, onEndless }) => {
  const record = useRecord();
  const left = useCountdown();
  const results = resultsOf(game);
  const score = results.filter(Boolean).length;
  const number = gameNumber(game.day);
  return (
    <>
      <div className="gm-result">
        <div>
          <p className="gm-score">{score}<span>/{ROUNDS}</span></p>
          <p className="gm-praise"><span className="txtx1 is-plain">{praise(score)}</span></p>
          <Stats items={[["Day streak", streakOf(record)], ["Longest streak", record.longest], ["Best daily", `${record.bestDaily}/${ROUNDS}`], ["Next game", left]]} />
        </div>
        <GameCard
          title={`Daily #${number}`}
          score={`${score}/${ROUNDS}`}
          note={streakOf(record) > 1 ? `${streakOf(record)} day streak` : praise(score)}
          tiles={game.pairs.map(([song], round) => ({ image: song.image, isRight: results[round] }))}
          text={`Which has more streams? #${number}\n${results.map((right) => (right ? "🟩" : "🟥")).join("")} ${score}/${ROUNDS}`}
        >
          <button type="button" onClick={onEndless}><span>play endless</span> <Arrow /></button>
        </GameCard>
      </div>
      <Recap pairs={game.pairs} results={results} />
    </>
  );
};

const Daily = ({ heading, onEndless }) => {
  const [first] = useState(() => openDaily(pool));
  const game = useDaily() ?? first;
  const [round, setRound] = useState(game.picks.length); // Behind the picks while an answer is up
  const [day, setDay] = useState(game.day);
  if (day !== game.day) { // The next day's game was opened, maybe in another tab
    setDay(game.day);
    setRound(game.picks.length);
  }
  useEffect(() => preload(game.pairs[round + 1]), [game.pairs, round]);
  // Left open overnight: the new game starts when they come back.
  useEffect(() => {
    const check = () => !document.hidden && today() !== game.day && openDaily(pool);
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [game.day]);

  const isDone = round >= ROUNDS;
  const results = resultsOf(game);
  return (
    <>
      {heading(isDone ? `Daily #${gameNumber(game.day)}` : `Daily #${gameNumber(game.day)} · ${round + 1}/${ROUNDS}`, isDone ? "That's today's game" : "Which has more streams?")}
      {isDone ? (
        <DailyResult game={game} onEndless={onEndless} />
      ) : (
        <>
          <div className="gm-steps" role="img" aria-label={`Matchup ${round + 1} of ${ROUNDS}`}>
            {game.pairs.map((pair, index) => <span key={pair[0].id} className={index < results.length ? (results[index] ? "is-right" : "is-wrong") : index === round ? "is-now" : ""} />)}
          </div>
          <Matchup key={`${game.day} ${round}`} pair={game.pairs[round]} onPick={pickDaily} onNext={() => setRound((now) => now + 1)} />
        </>
      )}
    </>
  );
};

const start = () => ({ pair: makeNext(0, [], pool), score: 0, recent: [], past: [], isOver: false, missed: false });
const RECENT = 24; // Songs that don't come back yet

const Endless = ({ heading }) => {
  const [game, setGame] = useState(start);
  const [before] = useState({ current: 0 }); // The best score when this run started
  const record = useRecord();
  if (game.score === 0 && !game.isOver) before.current = record.best;
  const { pair, score, past, isOver, missed } = game;

  const pick = (side) => {
    const right = isRight(pair, side);
    setGame((now) => ({ ...now, score: now.score + (right ? 1 : 0), missed: !right, past: [...now.past, { pair, right }] }));
    if (right) finishEndless(score + 1);
  };
  const next = () =>
    setGame((now) => {
      if (now.missed) return { ...now, isOver: true };
      const recent = [...now.pair.map(({ id }) => id), ...now.recent].slice(0, RECENT);
      return { ...now, recent, pair: makeNext(now.score, recent, pool) };
    });

  if (isOver) {
    const isBest = score > before.current;
    const shown = past.slice(-ROUNDS);
    return (
      <>
        {heading("Endless", isBest ? "New best" : "So close")}
        <div className="gm-result">
          <div>
            <p className="gm-score">{score}</p>
            <p className="gm-praise"><span className="txtx1 is-plain">in a row</span></p>
            <Stats items={[["Your best", record.best], ["Day streak", streakOf(record)]]} />
            <div className="ap-links"><button type="button" className="is-main" autoFocus onClick={() => setGame(start())}><span>go again</span> <Arrow /></button></div>
          </div>
          <GameCard
            title="Endless"
            score={String(score)}
            note={isBest ? "in a row, my new best" : "in a row"}
            tiles={shown.map(({ pair: [song], right }) => ({ image: song.image, isRight: right }))}
            text={`Which has more streams?\nI got ${score} in a row. Beat that.`}
          />
        </div>
        <Recap pairs={shown.map((item) => item.pair).reverse()} results={shown.map(({ right }) => right).reverse()} />
      </>
    );
  }
  return (
    <>
      {heading(`Endless · ${score} in a row · best ${record.best}`, "Which has more streams?")}
      <Matchup key={past.length - (missed || past.at(-1)?.pair === pair ? 1 : 0)} pair={pair} onPick={pick} onNext={next} />
    </>
  );
};

export default function GamePage() {
  usePageTitle("Game");
  const [mode, setMode] = useState("daily");
  const change = (name) => {
    setMode(name);
    window.scrollTo(0, 0);
  };
  const heading = (kind, title) => <Heading kind={kind} title={title} mode={mode} onMode={change} />;
  return (
    <div className="ap hp gm">
      <main>{mode === "daily" ? <Daily heading={heading} onEndless={() => change("endless")} /> : <Endless heading={heading} />}</main>
      <Footer>
        Spotify streams as of {countedOn}. 30-second previews provided courtesy of iTunes.
      </Footer>
      <MenuBar />
    </div>
  );
}
