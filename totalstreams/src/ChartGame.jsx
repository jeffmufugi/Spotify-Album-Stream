import { useState } from "react";
import AddButton from "./AddButton";
import { bigCover } from "./api";
import { SIZE, inOrder, orderLine, pickFive, shortCount } from "./chartOrder";
import RateLine, { RateSong } from "./RateLine";
import SaveButton from "./SaveButton";
import { shortName } from "./songNames";
import { toSong } from "./songPool";
import "./Play.css";

const ASKS = ["Tap the biggest one.", "Next biggest?", "And then?", "One more.", "Last one."];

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
              {isDone && <span className={`pl-bar ${isRight ? "is-right" : ""}`} style={{ width: `${(100 * item.streams) / shown[0].streams}%`, animationDelay: `${300 + index * 70}ms` }} />}
              {isDone && <p className="pl-small"><strong className="pl-streams">{shortCount(item.streams)}</strong> {isRight ? "you got it" : `you said ${said}`}</p>}
              {isDone && (
                <div className="pl-do">
                  {item.id ? <RateSong song={item} /> : <RateLine album={item} />}
                  {item.id ? <AddButton song={toSong(item)} className="hp-icon" /> : <SaveButton kind="album" item={item} />}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="pl-result" aria-live="polite">
        <div>
          <p className="pl-verdict">{result ? result.line : ASKS[chosen.length]}</p>
          <p>{result ? result.fact : "Put all five in order, from the most streams to the fewest."}</p>
        </div>
        <div className="ap-links">
          {isDone && <button type="button" className="is-main" onClick={again}><span>another five →</span></button>}
          {children}
        </div>
      </div>
    </div>
  );
}
