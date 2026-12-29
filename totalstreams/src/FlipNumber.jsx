import "./FlipNumber.css";

const ROLL = 10; // digits that pass by before the real one lands

// The digits leading up to this one, such as 3 → 3 4 5 … 1 2.
const leadUp = (digit) => Array.from({ length: ROLL }, (_, i) => (Number(digit) + i) % 10).join("\n");

// Shows a number whose digits flip into place, left to right, when it first appears.
export default function FlipNumber({ value, delay = 0 }) {
  const text = value.toLocaleString("en-US");
  return (
    <span key={text} className="flip" role="img" aria-label={text} style={{ "--roll": ROLL }}>
      {[...text].map((char, index) =>
        /\d/.test(char) ? (
          <span key={index} className="flip-slot">
            <span className="flip-digit" data-roll={leadUp(char)} style={{ animationDelay: `${delay + index * 60}ms` }}>
              {char}
            </span>
          </span>
        ) : (
          char
        )
      )}
    </span>
  );
}
