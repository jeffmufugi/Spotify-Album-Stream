import { useState } from "react";
import { Link } from "react-router-dom";
import { largeCover } from "./api";
import Arrow from "./Arrow";
import { pool } from "./songPool";
import { ROUNDS, gameNumber, makeDaily, resultsOf, streakOf, today, useDaily, useRecord } from "./streamGame";
import "./Game.css";

// Today's game on Discover: its first matchup, or how it went.
export default function GameTeaser() {
  const [day] = useState(() => today());
  const [first] = useState(() => makeDaily(day, pool)[0]);
  const saved = useDaily();
  const game = saved?.day === day ? saved : null;
  const streak = streakOf(useRecord(), day);
  const played = game?.picks.length ?? 0;
  const isDone = played === ROUNDS;
  const score = isDone && resultsOf(game).filter(Boolean).length;
  const pair = game?.pairs[Math.min(played, ROUNDS - 1)] ?? first;
  return (
    <section className="hp-section gm-teaser">
      <Link to="/game">
        <span className="gm-duo" aria-hidden="true">
          {pair.map((song) => <img key={song.id} src={largeCover(song.image)} alt="" loading="lazy" />)}
          <span className="gm-badge"><span className="txtx1 is-plain">or</span></span>
        </span>
        <span className="gm-pitch">
          <span className="ap-kind">Daily game #{gameNumber(day)}{streak > 0 && ` · ${streak} day streak`}</span>
          <h2 data-nav="Game" className="gm-ask">{isDone ? `You got ${score}/${ROUNDS} today` : "Which has more streams?"}</h2>
          <span>{isDone ? "New game at midnight. Endless mode never stops." : "Ten matchups a day, the same for everyone."}</span>
          <span className="gm-go"><span>{isDone ? "play endless" : played > 0 ? `keep going, ${played}/${ROUNDS}` : "play today's game"}</span> <Arrow /></span>
        </span>
      </Link>
    </section>
  );
}
