import { useState } from "react";

// Its arrows turn half around with every tap.
export default function ShuffleButton({ onClick }) {
  const [turns, setTurns] = useState(0);
  return (
    <button
      type="button"
      className="yo-shuffle"
      onClick={() => {
        setTurns(turns + 1);
        onClick();
      }}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" style={{ rotate: `${turns * 180}deg` }}>
        <path d="M1.5 4.5h2.6c1 0 1.9.5 2.4 1.3l2.9 4.4c.5.8 1.4 1.3 2.4 1.3h2.7M1.5 11.5h2.6c1 0 1.9-.5 2.4-1.3M9.4 5.8c.5-.8 1.4-1.3 2.4-1.3h2.7M12.5 2.5l2 2-2 2M12.5 9.5l2 2-2 2" />
      </svg>
      shuffle
    </button>
  );
}
