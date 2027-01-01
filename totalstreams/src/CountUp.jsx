import { useLayoutEffect, useRef } from "react";

const DURATION = 1200;

// Shows a number, counting up to it when it first appears, and on from there when it changes. With `last`, a ref that
// outlives it, it goes on from the number that was there before it.
export default function CountUp({ value, last }) {
  const ref = useRef(null);
  const own = useRef(0);
  const shown = last ?? own;

  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame;
    let start;
    const from = shown.current;
    ref.current.textContent = from.toLocaleString(); // Before the new one is seen
    const tick = (now) => {
      start ??= now;
      const progress = Math.min((now - start) / DURATION, 1);
      shown.current = Math.round(from + (value - from) * (1 - (1 - progress) ** 4));
      ref.current.textContent = shown.current.toLocaleString();
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, shown]);

  return (
    <strong ref={ref} className="hp-number">
      {value.toLocaleString()}
    </strong>
  );
}
