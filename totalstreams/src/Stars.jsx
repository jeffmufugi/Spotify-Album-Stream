import { useState } from "react";
import "./Stars.css";

// Its points are softly rounded.
const STAR = "M11.09 2.89Q12.00 1.00 12.91 2.89L14.96 7.18Q15.35 7.99 16.24 8.11L20.95 8.74Q23.03 9.02 21.51 10.46L18.07 13.74Q17.42 14.36 17.58 15.25L18.44 19.92Q18.82 21.98 16.97 20.99L12.79 18.73Q12.00 18.30 11.21 18.73L7.03 20.99Q5.18 21.98 5.56 19.92L6.42 15.25Q6.58 14.36 5.93 13.74L2.49 10.46Q0.97 9.02 3.05 8.74L7.76 8.11Q8.65 7.99 9.04 7.18Z";
export const inWords = (stars) => `${stars / 2} ${stars === 2 ? "star" : "stars"}`;

const Row = ({ stars }) => (
  <svg viewBox="0 0 152 24" aria-hidden="true">
    {[0, 1, 2, 3, 4].map((at) => (
      <g key={at} transform={`translate(${at * 32} 0)`}>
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
// A finger gets whole stars, as halves are too small to hit. Tapping the same star again makes it a half.
export function PickStars({ stars, onPick, onOver = () => {}, isBusy }) {
  const [over, setShown] = useState(null);
  const setOver = (value) => {
    setShown(value);
    onOver(value);
  };
  const pick = (value, isTouch) => {
    const whole = Math.ceil(value / 2) * 2;
    onPick(!isTouch ? value : stars === whole ? whole - 1 : whole);
  };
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
            onFocus={(event) => event.target.matches(":focus-visible") && setOver(value)}
            onBlur={() => setOver(null)}
            onClick={(event) => {
              setOver(null);
              pick(value, event.nativeEvent.pointerType === "touch");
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
