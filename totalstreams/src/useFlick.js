import { useRef } from "react";
import useSwipe from "./useSwipe";

const FLICK = 56; // How far a finger goes from one to the next

// On phones a finger flicks through `items`: each step picks the next one at once, and the last leads back to the first.
// Spread the result on an element that stays while they change, with `touch-action: pan-y`.
export default function useFlick(items, current, pick) {
  const startedOn = useRef(0);
  return useSwipe({
    onStart: () => (startedOn.current = Math.max(0, items.indexOf(current))),
    onMove: (x) => {
      const steps = Math.sign(-x) * Math.floor((Math.abs(x) + FLICK / 2) / FLICK); // The first one comes sooner
      const { length } = items;
      if (length > 0) pick(items[(((startedOn.current + steps) % length) + length) % length]);
    },
  });
}
