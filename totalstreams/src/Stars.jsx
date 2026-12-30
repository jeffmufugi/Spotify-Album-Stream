import { useState } from "react";
import "./Stars.css";

const STAR = "M12 1.8l3.1 6.6 7.2 1-5.2 5 1.3 7.2L12 18.1l-6.4 3.5 1.3-7.2-5.2-5 7.2-1z";
export const inWords = (stars) => `${stars / 2} ${stars === 2 ? "star" : "stars"}`;

const Row = ({ stars }) => (
  <svg viewBox="0 0 126 24" aria-hidden="true">
    {[0, 1, 2, 3, 4].map((at) => (
      <g key={at} transform={`translate(${at * 25.5} 0)`}>
        <path className="st-empty" d={STAR} />
        <path className="st-full" d={STAR} style={{ clipPath: `inset(0 ${100 - Math.min(2, Math.max(0, stars - at * 2)) * 50}% 0 0)` }} />
      </g>
    ))}
  </svg>
);

// Out of ten halves, so 7 is three and a half stars.
export default function Stars({ stars }) {
  return <span className="st" role="img" aria-label={inWords(stars)}><Row stars={stars} /></span>;
}

// Ten choices, one for each half of a star. They work with the arrow keys too.
export function PickStars({ stars, onPick, isBusy }) {
  const [over, setOver] = useState(null);
  return (
    <div className={`st is-picker ${isBusy ? "is-busy" : ""}`} role="radiogroup" aria-label="Your rating" onPointerLeave={() => setOver(null)}>
      <Row stars={over ?? stars ?? 0} />
      <div>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={value === stars}
            aria-label={inWords(value)}
            tabIndex={value === (stars ?? 1) ? 0 : -1}
            disabled={isBusy}
            onPointerEnter={(event) => event.pointerType === "mouse" && setOver(value)}
            onClick={() => {
              setOver(null);
              onPick(value);
            }}
            onKeyDown={(event) => {
              const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
              if (!step) return;
              event.preventDefault();
              (step > 0 ? event.currentTarget.nextSibling : event.currentTarget.previousSibling)?.focus();
            }}
          />
        ))}
      </div>
    </div>
  );
}
