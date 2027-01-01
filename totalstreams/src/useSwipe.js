import { useRef } from "react";

const SLOP = 8; // Less than this is a tap

// Follows a finger sideways, from its first few pixels. Spread the result on an element with `touch-action: pan-y`, so
// up and down still scrolls the page. Gives onMove(x) and, when it lifts, onEnd(x, speed) in pixels per millisecond.
// `onEnd` gets 0 when the browser takes over. `withMouse` follows a mouse that drags, too.
export default function useSwipe({ onStart, onMove, onEnd, withMouse }) {
  const drag = useRef(null);
  const justSwiped = useRef(false);
  const finish = (event, isDone) => {
    const { current } = drag;
    if (current?.id !== event.pointerId) return;
    drag.current = null;
    if (current.isMoving) onEnd?.(isDone ? event.clientX - current.x : 0, isDone ? current.speed : 0);
  };
  return {
    onPointerDown: (event) => {
      justSwiped.current = false;
      if ((event.pointerType === "mouse" && (!withMouse || event.button !== 0)) || !event.isPrimary) return;
      drag.current = { id: event.pointerId, x: event.clientX, lastX: event.clientX, lastAt: event.timeStamp, speed: 0, isMoving: false };
    },
    onPointerMove: (event) => {
      const { current } = drag;
      if (current?.id !== event.pointerId) return;
      const x = event.clientX - current.x;
      if (!current.isMoving) {
        if (Math.abs(x) < SLOP) return;
        current.isMoving = true;
        justSwiped.current = true;
        event.currentTarget.setPointerCapture(event.pointerId); // What's under the finger may be swapped for the next one
        onStart?.();
      }
      current.speed = (event.clientX - current.lastX) / Math.max(1, event.timeStamp - current.lastAt);
      current.lastX = event.clientX;
      current.lastAt = event.timeStamp;
      onMove?.(x);
    },
    onPointerUp: (event) => finish(event, true),
    onPointerCancel: (event) => finish(event, false),
    // Lifting the finger isn't a tap on what's under it.
    onClickCapture: (event) => {
      if (!justSwiped.current) return;
      justSwiped.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
