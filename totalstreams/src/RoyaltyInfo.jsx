import { useEffect, useRef } from "react";
import "./ListenBubble.css";
import "./RoyaltyInfo.css";

const EDGE = 12; // kept free on each side of the screen
// Spotify doesn't publish a rate, so the range comes from a distributor that pays artists.
const SOURCES = [
  ["TuneCore: pay per stream", "https://www.tunecore.com/guides/how-much-does-spotify-pay"],
  ["Spotify: how royalties work", "https://support.spotify.com/us/artists/article/understanding-spotify-royalties/"],
];

// An "i" button that explains the estimate in a glass bubble. The browser opens it, and closes it
// on Escape or a tap elsewhere.
export default function RoyaltyInfo({ colors }) {
  const buttonRef = useRef(null);
  const bubbleRef = useRef(null);

  useEffect(() => {
    const bubble = bubbleRef.current;
    const close = () => bubble.matches(":popover-open") && bubble.hidePopover();
    const toggled = ({ newState }) => {
      if (newState !== "open") return;
      const { left: start, width: size, top, bottom } = buttonRef.current.getBoundingClientRect();
      const x = start + size / 2;
      const { offsetWidth: width, offsetHeight: height } = bubble;
      const left = Math.max(EDGE, Math.min(x - width / 2, document.documentElement.clientWidth - width - EDGE));
      const isAbove = top - height - 8 > EDGE; // keeps the amount below the button in view
      bubble.style.left = `${left}px`;
      bubble.style.top = `${isAbove ? top - height - 8 : bottom + 8}px`;
      bubble.style.transformOrigin = `${x - left}px ${isAbove ? "100%" : "0"}`; // grows out of the button
    };
    bubble.addEventListener("toggle", toggled);
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    return () => {
      bubble.removeEventListener("toggle", toggled);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, []);

  return (
    <>
      <button ref={buttonRef} type="button" className="ri-button" popovertarget="royalty-info" aria-label="How this is estimated">
        i
      </button>
      <div
        ref={bubbleRef}
        id="royalty-info"
        popover="auto"
        className="lb ri"
        role="dialog"
        aria-labelledby="royalty-info-title"
        style={colors ? { "--art-1": colors[0], "--art-2": colors[1] } : undefined}
      >
        <h3 id="royalty-info-title">How we estimate this</h3>
        <p>
          Total Spotify streams × $0.003–$0.005, the average range reported by TuneCore, which distributes music for
          artists.
        </p>
        <p>
          Spotify doesn&apos;t set a rate per stream. It pays rights holders by their share of all streams, and labels,
          writers and artists split that.
        </p>
        <h4>Sources</h4>
        <ul>
          {SOURCES.map(([label, url]) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer">{label} ↗</a>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
