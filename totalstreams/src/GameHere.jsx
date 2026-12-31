import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { largeCover } from "./api";
import Arrow from "./Arrow";
import GameSong from "./GameSong";
import { pool } from "./songPool";
import { ROUNDS, gameNumber, isRight, makeDaily, openDaily, pickDaily, resultsOf, streakOf, today, useDaily, useRecord } from "./streamGame";
import "./Game.css";

// Today's game, played right on Discover. It's the same game as on its own page, so either one goes on where the
// other stopped. Nothing is saved before the first pick.
export default function GameHere({ preview }) {
  const [day] = useState(() => today());
  const [first] = useState(() => makeDaily(day, pool));
  const saved = useDaily();
  const [answer, setAnswer] = useState(null); // The one still up: { round, side }
  const streak = streakOf(useRecord(), day);
  const game = saved?.day === day ? saved : { pairs: first, picks: [] };
  const results = resultsOf(game);
  const score = results.filter(Boolean).length;
  const isDone = game.picks.length === ROUNDS;
  const round = Math.min(answer?.round ?? game.picks.length, ROUNDS - 1);
  const pair = game.pairs[round];
  const side = answer?.side ?? (isDone ? game.picks[round] : null);
  const isOver = isDone && !answer;

  useEffect(() => {
    if (side !== null) game.pairs[round + 1]?.forEach(({ image }) => (new Image().src = largeCover(image)));
  }, [side, round, game.pairs]);

  const pick = (choice) => {
    if (side !== null) return;
    openDaily(pool);
    pickDaily(choice);
    setAnswer({ round, side: choice });
  };

  const ask = isOver ? `You got ${score}/${ROUNDS} today` : side === null ? "Which has more streams?" : isRight(pair, side) ? "You got it" : "Not this one";
  return (
    <section className="hp-section gm gm-here">
      <div className="gm-board">
        {pair.map((song, index) => (
          <GameSong key={song.id} song={song} side={index} picked={side} wins={isRight(pair, index)} preview={preview.from(pair)} onPick={pick} />
        ))}
        <span className="gm-badge"><span className="txtx1 is-plain">or</span></span>
      </div>
      <div className="gm-pitch">
        <p className="ap-kind">Daily game #{gameNumber(day)}{streak > 0 && ` · ${streak} day streak`}</p>
        <h2 data-nav="Game" className="gm-ask" role="status">{ask}</h2>
        <div className="gm-steps" role="img" aria-label={`${game.picks.length} of ${ROUNDS} played, ${score} right`}>
          {game.pairs.map((_, index) => (
            <span key={index} className={index < game.picks.length ? (results[index] ? "is-right" : "is-wrong") : index === round ? "is-now" : undefined} />
          ))}
        </div>
        {side === null && <p>Tap the bigger song. Ten a day, the same ten for everyone.</p>}
        {answer && (
          <button type="button" className="gm-go" onClick={() => setAnswer(null)}>
            <span>{isDone ? "see your score" : `next, ${game.picks.length + 1}/${ROUNDS}`}</span> <Arrow />
          </button>
        )}
        {isOver && (
          <>
            <p>New game at midnight in New York.</p>
            <Link to="/game" className="gm-go"><span>share it, or play endless</span> <Arrow /></Link>
          </>
        )}
      </div>
    </section>
  );
}
