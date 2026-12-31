import { useCallback, useEffect, useRef, useState } from "react";
import AlbumLink from "./AlbumLink";
import appleIcon from "./assets/apple-music.png";
import spotifyIcon from "./assets/spotify-icon.png";
import SaveSong from "./SaveSong";
import "./ListenBubble.css";

const EDGE = 12; // kept free on each side of the screen
const MENU = 64; // the bar at the bottom
const FADE_OUT = 220; // matches the closing transition in the CSS

// A tap elsewhere closes the bubble, but the browser still clicks what's under the finger. This drops that click.
// Not for the mouse, which can go straight from one song's bubble to the next.
const dropClick = () => {
  const drop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    stop();
  };
  // A swipe or a long press makes no click, so the next touch or key ends the wait.
  const stop = () => {
    document.removeEventListener("click", drop, true);
    for (const type of ["pointerdown", "pointercancel", "keydown"]) document.removeEventListener(type, stop, true);
  };
  document.addEventListener("click", drop, true);
  for (const type of ["pointerdown", "pointercancel", "keydown"]) document.addEventListener(type, stop, true);
};

// A small glass bubble asking where to listen. `spot` is what was tapped: a new one moves the
// bubble there. The browser closes it on Escape or a tap elsewhere.
// `album`, when given, adds a way to the album's page here: { to, state, cover }, or
// { find, cover } when that has to be looked up first (see AlbumLink.jsx).
// `label` says what it is for, when that isn't listening.
// `song`, when given, can be added to a playlist (see playlistStore.js).
export default function ListenBubble({ spot, name, album, song, label, spotify, apple, colors, onClose }) {
  const ref = useRef(null);
  const [light, setLight] = useState(null); // where the highlight is, and whether it glides there

  // Beside the tap, on whichever side has room.
  const place = useCallback(() => {
    const bubble = ref.current;
    if (!bubble) return;
    const { x, top, bottom } = spot;
    const { offsetWidth: width, offsetHeight: height } = bubble;
    const left = Math.max(EDGE, Math.min(x - width / 2, document.documentElement.clientWidth - width - EDGE));
    const isAbove = bottom + height + EDGE > window.innerHeight - MENU && top - height - 6 > 0;
    bubble.style.left = `${left}px`;
    bubble.style.top = `${isAbove ? top - height - 6 : bottom + 6}px`;
    bubble.style.transformOrigin = `${x - left}px ${isAbove ? "100%" : "0"}`; // grows out of the tap
  }, [spot]);

  useEffect(() => {
    const bubble = ref.current;
    bubble.showPopover();
    place();
    bubble.querySelector("a, button").focus({ preventScroll: true });

    let timer;
    const close = () => bubble.matches(":popover-open") && bubble.hidePopover();
    const touched = ({ pointerType, target }) => {
      if (pointerType !== "mouse" && bubble.matches(":popover-open") && !bubble.contains(target)) dropClick();
    };
    const toggled = (event) => {
      if (event.newState === "closed") timer = setTimeout(onClose, FADE_OUT);
    };
    bubble.addEventListener("beforetoggle", toggled);
    document.addEventListener("pointerdown", touched);
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    return () => {
      clearTimeout(timer);
      bubble.removeEventListener("beforetoggle", toggled);
      document.removeEventListener("pointerdown", touched);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
      close();
    };
  }, [place, onClose]);

  const lightUp = ({ currentTarget: { offsetLeft: left, offsetWidth: width } }) =>
    setLight((before) => ({ left, width, isOn: true, glides: !!before?.isOn }));
  const dim = () => setLight((before) => before && { ...before, isOn: false });

  const shared = {
    onPointerEnter: lightUp,
    onFocus: (event) => event.currentTarget.matches(":focus-visible") && lightUp(event),
    onClick: () => ref.current.hidePopover(),
  };
  const option = (label, icon, href) => (
    <a href={href} target="_blank" rel="noreferrer" {...shared}>
      <img className="lb-logo" src={icon} alt="" width="24" height="24" />
      {label}
    </a>
  );

  return (
    <div
      ref={ref}
      popover="auto"
      className="lb"
      role="dialog"
      aria-label={label ?? `Listen to ${name}`}
      style={colors ? { "--art-1": colors[0], "--art-2": colors[1] } : undefined}
    >
      <div className="lb-options" onPointerLeave={dim}>
        <span
          className={`lb-light ${light?.isOn ? "is-on" : ""} ${light?.glides ? "is-gliding" : ""}`}
          style={light ? { width: light.width, translate: `${light.left}px` } : undefined}
        />
        {album && (
          <AlbumLink to={album.to} state={album.state} find={album.find} {...shared}>
            {(message) => (
              <>
                {album.cover && <img className="lb-cover" src={album.cover} alt="" width="24" height="24" />}
                {message ?? "Album"}
              </>
            )}
          </AlbumLink>
        )}
        {option("Spotify", spotifyIcon, spotify)}
        {option("Apple Music", appleIcon, apple)}
      </div>
      {song && <SaveSong key={song.id} song={song} onResize={place} />}
    </div>
  );
}
