import { useEffect, useRef } from "react";

const DURATION = 1200;

// Shows a number, counting up to it when it first appears.
export default function CountUp({ value }) {
  const ref = useRef(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame;
    let start;
    const tick = (now) => {
      start ??= now;
      const progress = Math.min((now - start) / DURATION, 1);
      ref.current.textContent = Math.round(value * (1 - (1 - progress) ** 4)).toLocaleString();
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <strong ref={ref} className="hp-number">
      {value.toLocaleString()}
    </strong>
  );
}
