import { useEffect, useRef, useState } from "react";
import PlayMark from "./PlayMark";

// Holds a slideshow while the pointer, a finger or the keyboard is on it, and lets the visitor stop it. For
// visitors who asked for less motion it starts stopped. `current` is the slide it shows.
// Spread `area` on the slideshow's element, and put the button inside.
export default function useSlideshow(current) {
  const ref = useRef(null);
  const [isStopped, setStopped] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [isOver, setOver] = useState(false);
  const [isFocused, setFocused] = useState(false);

  // A new slide can take away what had the focus, and the browser doesn't tell.
  useEffect(() => {
    if (!ref.current?.contains(document.activeElement)) setFocused(false);
  }, [current]);

  return {
    isHeld: isStopped || isOver || isFocused,
    area: {
      ref,
      onPointerEnter: () => setOver(true), // A finger enters when it touches, and leaves when it lifts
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
