import { useState } from "react";
import { bigCover } from "./api";
import { SIZE, inOrder, orderLine, pickFive, shortCount } from "./chartOrder";
import { shortName } from "./songNames";
import "./Play.css";

// Five from a chart, to tap from the most streamed down. After the fifth they fall into their real order, with their streams.
export default function ChartGame({ list, children }) {
  const [five, setFive] = useState(() => pickFive(list));
  const [chosen, setChosen] = useState([]);
  const isDone = chosen.length === SIZE;
  const shown = isDone ? inOrder(five) : five;
  const result = isDone ? orderLine(chosen) : null;
  const tap = (item) => setChosen(chosen.includes(item) ? chosen.filter((other) => other !== item) : [...chosen, item]);
  const again = () => {
    setFive(pickFive(list));
    setChosen([]);
  };
  return (
    <div className="pl-order">
      <ol aria-label={isDone ? "In their real order" : "Tap the most streamed first"}>
        {shown.map((item, index) => {
          const said = chosen.indexOf(item) + 1;
          const isRight = isDone && said === index + 1;
          return (
            <li key={item.id ?? item.albumId} className={isDone ? "pl-in" : undefined} style={isDone ? { animationDelay: `${index * 70}ms` } : undefined}>
              <button type="button" disabled={isDone} aria-pressed={said > 0} onClick={() => tap(item)}>
                <span className="pl-pic">
                  <img src={bigCover(item.image)} alt="" loading="lazy" draggable="false" />
                  {(said > 0 || isDone) && <span className={`pl-number ${isRight ? "is-right" : ""}`}>{isDone ? index + 1 : said}</span>}
                </span>
                <span className="pl-title">{shortName(item.name)}</span>
                <span className="pl-small">{item.artist}</span>
              </button>
              {isDone && <p className="pl-small"><strong className="pl-streams">{shortCount(item.streams)}</strong> {isRight ? "you got it" : `you said ${said}`}</p>}
            </li>
          );
        })}
      </ol>
      <div className="pl-result" aria-live="polite">
        <p>{result ? <><strong>{result.line}</strong> {result.fact}</> : chosen.length === 0 ? "Tap the one with the most streams first, then the next, down to the fewest." : `${chosen.length} of ${SIZE}. Tap one again to take it back.`}</p>
        <div className="ap-links">
          {isDone && <button type="button" className="is-main" onClick={again}><span>another five →</span></button>}
          {children}
        </div>
      </div>
    </div>
  );
}
