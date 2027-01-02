import { useEffect, useRef, useState } from "react";
import PlayMark from "./PlayMark";

// Holds a slideshow while the pointer, a finger or the keyboard is on it, and lets the visitor stop it. For
// visitors who asked for less motion, and on phones, it starts stopped. `current` is the slide it shows.
// Call `stop` when they pick a slide themselves, so the next one doesn't come before they're done with it.
// With `holds`, a selector, only the pointer on those parts holds it, for a slideshow as big as the screen. That one
// also moves on phones, where a finger anywhere holds it, and waits while it's scrolled out of sight.
// Spread `area` on the slideshow's element, and put the button inside.
const LESS = "(prefers-reduced-motion: reduce)";
const STILL = `${LESS}, (max-width: 760px), (max-width: 1000px) and (orientation: portrait)`;

export default function useSlideshow(current, holds) {
  const ref = useRef(null);
  const [isStopped, setStopped] = useState(() => matchMedia(holds ? LESS : STILL).matches);
  const [isOver, setOver] = useState(false);
  const [isFocused, setFocused] = useState(false);
  const [isAway, setAway] = useState(false);

  useEffect(() => {
    if (!holds) return;
    const watcher = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting), { rootMargin: "-25% 0px" });
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, [holds]);

  // A new slide can take away what had the focus, and the browser doesn't tell.
  useEffect(() => {
    if (!ref.current?.contains(document.activeElement)) setFocused(false);
  }, [current]);

  return {
    isHeld: isStopped || isOver || isFocused || isAway,
    stop: () => setStopped(true),
    area: {
      ref,
      onPointerOver: ({ target, pointerType }) => holds && setOver(pointerType !== "mouse" || !!target.closest(holds)),
      onPointerEnter: () => !holds && setOver(true), // A finger enters when it touches, and leaves when it lifts
      onPointerLeave: () => setOver(false),
      onPointerCancel: () => setOver(false),
      onFocus: (event) => event.target.matches(":focus-visible") && setFocused(true),
      onBlur: (event) => !event.currentTarget.contains(event.relatedTarget) && setFocused(false),
    },
    button: (
      <button type="button" className="hp-pause" aria-label={isStopped ? "Play the slideshow" : "Pause the slideshow"} onClick={() => setStopped(!isStopped)}>
        <PlayMark isPlaying={!isStopped} />
        <span>{isStopped ? "play" : "pause"}</span>
      </button>
    ),
  };
}
