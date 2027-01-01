import { useEffect, useRef, useState } from "react";
import { pause } from "./player";
import PlayMark from "./PlayMark";
import SaveButton from "./SaveButton";
import useArtColors from "./useArtColors";
import useSwipe from "./useSwipe";
import VideoByline from "./VideoByline";
import VideoFrame from "./VideoFrame";
import "./VideoPlayer.css";

const COLUMNS = [64, 78, 70, 82, 74, 68]; // Seconds until each is back where it began. Phones show two
const ROWS = 10; // Enough to fill a tall screen
const FAR = 60; // Pixels to swipe to the next one

// A small still, without YouTube's black bars.
const small = (image) => image.replace(/\/(maxres|hq720|hq|sd)(default)?\.jpg$/, "/mqdefault.jpg").replace("1600x900", "320x180");

// A video as big as the screen allows, with the others floating by around it, like the covers around the big music
// player (BigPlayer.jsx). They go quiet and take on the video's colors. A tap on one plays it, and the space between
// them closes it. Nothing is ever over the video itself, as YouTube asks.
export default function VideoPlayer({ items: latest, first, onClose }) {
  const [items] = useState(latest); // Kept as they were, so none move while someone watches
  const [index, setIndex] = useState(() => Math.max(0, items.indexOf(first)));
  const video = items[index];
  const [colors, setColors] = useState(null);
  const found = useArtColors(small(video.image));
  useEffect(() => {
    if (found) setColors(found); // The last one's stay until then
  }, [found]);

  const dialog = useRef(null);
  const screen = useRef(null);
  const from = useRef(null); // Where the still was that they tapped
  const play = (next, still) => {
    if (next < 0 || next >= items.length || next === index) return;
    from.current = still?.getBoundingClientRect() ?? null;
    setIndex(next);
  };
  const turn = (step) => play(index + step);
  const close = () => dialog.current.close();

  // It flies into the middle from there.
  useEffect(() => {
    const start = from.current;
    if (!start || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const end = screen.current.getBoundingClientRect();
    const scale = start.width / end.width;
    screen.current.animate(
      [{ transform: `translate(${start.left - end.left}px, ${start.top - end.top}px) scale(${scale})` }, { transform: "none" }],
      { duration: 520, easing: "cubic-bezier(0.3, 0.9, 0.25, 1)" }
    );
  }, [index]);

  const latestTurn = useRef(turn);
  useEffect(() => {
    latestTurn.current = turn;
  });
  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
    document.documentElement.style.overflow = "hidden"; // The page stays put behind it
    pause(); // Not two sounds at once
    const pressed = ({ key }) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[key];
      if (step) latestTurn.current(step);
    };
    window.addEventListener("keydown", pressed);
    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", pressed);
    };
  }, []);
  const swipe = useSwipe({ onEnd: (x) => Math.abs(x) > FAR && turn(x < 0 ? 1 : -1) });

  return (
    <dialog ref={dialog} className="vp" aria-label="Video" onClose={onClose} style={colors ? { "--vp-1": colors[0], "--vp-2": colors[1] } : undefined} {...swipe}>
      {/* The buttons do all of this too, so keyboards and screen readers skip the moving stills. */}
      <div className="vp-others" aria-hidden="true" onClick={(event) => !event.target.closest("button") && close()}>
        {items.length > 1 && COLUMNS.map((seconds, column) => (
          <div key={seconds} className="vp-column" style={{ animationDuration: `${seconds}s` }}>
            {Array.from({ length: ROWS * 2 }, (_, row) => {
              const item = items[((row % ROWS) + 1 + column * 3) % items.length]; // Each column starts further on
              return (
                <button key={row} type="button" tabIndex={-1} title={item.title} onClick={({ currentTarget }) => play(items.indexOf(item), currentTarget)}>
                  <img src={small(item.image)} alt="" decoding="async" />
                  <PlayMark />
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="vp-stage">
        <div ref={screen} className="vp-screen">
          <img src={video.image} alt="" />
          <VideoFrame key={video.id} video={video} />
        </div>
        <div className="vp-bar">
          <div className="vp-words" aria-live="polite">
            <p>{video.title}</p>
            <VideoByline video={video} />
          </div>
          <div className="vp-buttons">
            {items.length > 1 && (
              <span className="vp-step">
                <button type="button" aria-label="Previous video" disabled={index === 0} onClick={() => turn(-1)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 3L5.5 8l5 5" /></svg></button>
                <span>{index + 1}/{items.length}</span>
                <button type="button" aria-label="Next video" disabled={index === items.length - 1} onClick={() => turn(1)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 3l5 5-5 5" /></svg></button>
              </span>
            )}
            <SaveButton key={video.id} kind="video" item={video} />
            <button type="button" aria-label="Close" onClick={close}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg></button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
