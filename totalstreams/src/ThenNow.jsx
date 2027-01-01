import { useEffect, useRef, useState } from "react";
import { bigCover } from "./api";
import PlayMark from "./PlayMark";
import { shortCount } from "./shortCount";
import { shortName } from "./songNames";

const BEAT = 1300; // Long enough to take in how it was
const THEN = 0.46; // How wide the smaller hit was beside the bigger one. Nobody kept its plays, so this is only "smaller"
const LEAST = 0.46; // Any smaller and a cover is too small to see

// Two hits of one year as their covers, which trade sizes: the bigger hit back then, and the more played one now. Now, each
// cover's area is how much it's played. It starts in the past, and turns to now once it's on screen. Give it a key for each hit.
export default function ThenNow({ hit, preview, playerOf }) {
  const box = useRef(null);
  const [isNow, setIsNow] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const timer = useRef(null);
  const { pair } = hit;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      timer.current = setTimeout(() => setIsNow(true), BEAT);
    }, { threshold: 0.6 });
    observer.observe(box.current);
    return () => {
      observer.disconnect();
      clearTimeout(timer.current);
    };
  }, []);

  const turn = (next) => {
    clearTimeout(timer.current);
    setIsNow(next);
  };
  const ratio = isNow ? Math.max(LEAST, Math.sqrt(Math.min(hit.daily, pair.daily) / Math.max(hit.daily, pair.daily))) : THEN;
  const isBig = (song, other) => (isNow ? song.daily > other.daily : song.place < other.place);
  return (
    <div ref={box} className={`tn ${isNow ? "is-now" : ""}`}>
      <div className="tn-covers">
        {[[hit, pair], [pair, hit]].map(([song, other]) => {
          const isPlaying = !!song.apple && preview.url === song.apple.preview;
          const share = (isBig(song, other) ? 1 : ratio) / (1 + ratio);
          return (
            <div key={song.id} className={`tn-one ${isBig(song, other) ? "is-big" : ""}`} style={{ "--share": share }}>
              <button type="button" className="tn-cover" disabled={!song.apple} aria-label={`${isPlaying ? "Pause" : "Play"} ${song.name} by ${song.artist}`} onClick={() => playerOf(song).toggle(song.apple.preview)}>
                <img src={bigCover(song.image)} alt="" />
                {song.apple && <span className="tn-play" aria-hidden="true"><PlayMark isPlaying={isPlaying} /></span>}
              </button>
              <p className="tn-name">{shortName(song.name)}</p>
              <p key={isNow ? "now" : "then"} className="tn-count">{isNow ? `${shortCount(song.daily)} plays` : `No. ${song.place}`}</p>
            </div>
          );
        })}
      </div>
      <div className="tn-when" role="group" aria-label="When">
        <button type="button" aria-pressed={!isNow} onClick={() => turn(false)}>{hit.year}</button>
        <button type="button" aria-pressed={isNow} onClick={() => turn(true)}>Now</button>
      </div>
    </div>
  );
}
