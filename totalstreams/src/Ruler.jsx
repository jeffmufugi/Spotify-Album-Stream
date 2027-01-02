import { useEffect, useLayoutEffect, useRef } from "react";
import { clamp, nearest, restOf, wrap } from "./rulerMath";
import "./Ruler.css";

const LONG = 30; // Pixels, for a line that stands out
const SHORT = 18;
const EASE = 0.2; // How much of the way it goes each frame
const TAP = 5; // Less than this isn't a drag
const WHEEL_ENDS = 140; // A trackpad that's quiet this long has let go

// The lines of a ruler, which slide under a mark in the middle: drag it, flick it, scroll it sideways, click a line or use the arrow keys.
// `index` is which of `count` is under the mark, and `onPick` hears each one that passes. When it `loops`, the last leads on to
// the first again, so it can be spun either way from anywhere. Only the first line is longer then, and the only words are the ones under the
// mark, from `label`. Otherwise `numberAt` gives the longer lines their numbers. The app has the same one (Ruler.swift).
export default function Ruler({ count, index, onPick, name, label, loops = false, numberAt, className = "" }) {
  const box = useRef(null);
  const canvas = useRef(null);
  const latest = useRef({});
  latest.current = { count, index, onPick, loops, numberAt };
  const now = useRef({ spot: index, to: index, told: index, frame: 0, isHeld: false, width: 0, ink: "#464646", font: "" }).current;
  const step = loops ? 20 : 16;

  const actions = useRef(null);
  actions.current ??= (() => {
    const draw = () => {
      const { count, loops, numberAt } = latest.current;
      const gap = loops ? 20 : 16;
      const element = canvas.current;
      if (!element || !now.width) return;
      const sharp = window.devicePixelRatio || 1;
      const height = element.clientHeight;
      if (element.width !== Math.round(now.width * sharp)) element.width = Math.round(now.width * sharp);
      if (element.height !== Math.round(height * sharp)) element.height = Math.round(height * sharp);
      const pen = element.getContext("2d");
      pen.setTransform(sharp, 0, 0, sharp, 0, 0);
      pen.clearRect(0, 0, now.width, height);
      pen.fillStyle = now.ink;
      pen.font = now.font;
      pen.textAlign = "center";
      const middle = now.width / 2;
      const reach = Math.ceil(middle / gap) + 2;
      for (let line = Math.round(now.spot) - reach; line <= Math.round(now.spot) + reach; line += 1) {
        if (!loops && (line < 0 || line >= count)) continue;
        const number = loops ? null : numberAt?.(line);
        const isLong = loops ? wrap(line, count) === 0 : number != null;
        const x = middle + (line - now.spot) * gap;
        pen.globalAlpha = isLong ? 0.9 : 0.35;
        pen.fillRect(x - (isLong ? 1 : 0.5), 0, isLong ? 2 : 1, isLong ? LONG : SHORT);
        if (number != null) {
          pen.globalAlpha = 0.85;
          pen.fillText(number, x, height - 4);
        }
      }
    };
    const tell = (isTouch) => {
      const { count, onPick } = latest.current;
      const next = wrap(now.spot, count);
      if (next === now.told) return;
      now.told = next;
      if (isTouch) navigator.vibrate?.(4); // A tick, on phones that can
      onPick(next);
    };
    const glide = (isQuiet) => {
      cancelAnimationFrame(now.frame);
      const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const move = () => {
        const isThere = isStill || Math.abs(now.to - now.spot) < 0.01;
        now.spot = isThere ? now.to : now.spot + (now.to - now.spot) * EASE;
        now.frame = isThere ? 0 : requestAnimationFrame(move);
        draw();
        if (!isQuiet) tell();
      };
      move();
    };
    const put = (spot, isTouch) => {
      const { count, loops } = latest.current;
      cancelAnimationFrame(now.frame);
      now.frame = 0;
      now.spot = now.to = loops ? spot : clamp(spot, count);
      draw();
      tell(isTouch);
    };
    const settle = (spot) => {
      now.to = latest.current.loops ? spot : clamp(spot, latest.current.count);
      glide(false);
    };
    return { draw, glide, put, settle };
  })();
  const { draw, glide, put, settle } = actions.current;

  useLayoutEffect(() => {
    const look = () => {
      const style = getComputedStyle(box.current);
      now.width = box.current.clientWidth;
      now.ink = style.color;
      now.font = `300 13px ${style.fontFamily}`;
      draw();
    };
    look();
    const resized = new ResizeObserver(look);
    resized.observe(box.current);
    document.fonts?.ready.then(() => canvas.current && look());
    return () => {
      resized.disconnect();
      cancelAnimationFrame(now.frame);
      now.frame = 0;
    };
  }, [draw, now]);

  // Changed from somewhere else, such as a flick on the picture
  useEffect(() => {
    if (now.isHeld || index === now.told) return;
    now.told = index;
    now.to = nearest(now.spot, index, count, loops);
    glide(true);
  }, [index, count, loops, glide, now]);

  // Sideways on a trackpad. The page keeps up and down.
  useEffect(() => {
    const element = box.current;
    let timer;
    const wheel = (event) => {
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault(); // Or the browser leaves the page
      event.stopPropagation();
      now.isHeld = true;
      put(now.spot + event.deltaX / step);
      clearTimeout(timer);
      timer = setTimeout(() => {
        now.isHeld = false;
        settle(Math.round(now.spot));
      }, WHEEL_ENDS);
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => {
      clearTimeout(timer);
      now.isHeld = false;
      element.removeEventListener("wheel", wheel);
    };
  }, [now, put, settle, step]);

  const drag = useRef(null);
  const press = (event) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    cancelAnimationFrame(now.frame);
    now.isHeld = true;
    drag.current = { from: event.clientX, spot: now.spot, x: event.clientX, at: event.timeStamp, speed: 0, isMoved: false };
  };
  const move = (event) => {
    const held = drag.current;
    if (!held) return;
    if (!held.isMoved && Math.abs(event.clientX - held.from) < TAP) return;
    held.isMoved = true;
    const time = Math.max(1, event.timeStamp - held.at);
    held.speed = held.speed * 0.6 + ((held.x - event.clientX) / step / time) * 0.4;
    held.x = event.clientX;
    held.at = event.timeStamp;
    put(held.spot + (held.from - event.clientX) / step, event.pointerType === "touch");
  };
  const lift = (event) => {
    const held = drag.current;
    if (!held) return;
    drag.current = null;
    now.isHeld = false;
    if (event.type === "pointercancel") return settle(Math.round(now.spot));
    if (!held.isMoved) {
      const { left, width } = event.currentTarget.getBoundingClientRect();
      return settle(Math.round(now.spot + (event.clientX - left - width / 2) / step));
    }
    settle(restOf(now.spot, event.timeStamp - held.at > 80 ? 0 : held.speed, count, loops));
  };
  const key = (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const at = Math.round(now.to);
    const to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, PageUp: at + 10, PageDown: at - 10, Home: nearest(at, 0, count, loops), End: nearest(at, count - 1, count, loops) }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    settle(to);
  };

  const words = label(index);
  return (
    <div
      ref={box}
      className={`rz ${loops ? "" : "has-numbers"} ${className}`}
      role="slider"
      tabIndex={0}
      aria-label={name}
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={index + 1}
      aria-valuetext={words}
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={lift}
      onPointerCancel={lift}
      onKeyDown={key}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <span className="rz-mark" aria-hidden="true" />
      {loops && <span className="rz-label" aria-hidden="true">{words}</span>}
    </div>
  );
}
