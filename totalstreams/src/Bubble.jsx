import { useEffect, useRef } from "react";
import "./ListenBubble.css";
import "./Bubble.css";

const EDGE = 12; // kept free on each side of the screen
const GAP = 8; // between the button and the bubble

// A button that opens a glass bubble, above it when there's room. The browser opens it, and closes
// it on Escape or a tap elsewhere. `button` holds the button's props.
export default function Bubble({ id, titleId, button, colors, onClosed, children }) {
  const buttonRef = useRef(null);
  const bubbleRef = useRef(null);
  const whenClosed = useRef(onClosed);
  useEffect(() => {
    whenClosed.current = onClosed;
  });

  useEffect(() => {
    const bubble = bubbleRef.current;
    const isOpen = () => bubble.matches(":popover-open");
    const place = () => {
      if (!isOpen()) return;
      const { left: start, width: size, top, bottom } = buttonRef.current.getBoundingClientRect();
      const x = start + size / 2;
      const { offsetWidth: width, offsetHeight: height } = bubble;
      const left = Math.max(EDGE, Math.min(x - width / 2, document.documentElement.clientWidth - width - EDGE));
      const isAbove = top - height - GAP > EDGE;
      bubble.style.left = `${left}px`;
      bubble.style.top = `${isAbove ? top - height - GAP : bottom + GAP}px`;
      bubble.style.transformOrigin = `${x - left}px ${isAbove ? "100%" : "0"}`; // grows out of the button
    };
    const close = () => isOpen() && bubble.hidePopover();
    const toggled = ({ newState }) => (newState === "open" ? place() : whenClosed.current?.());
    const resized = new ResizeObserver(place); // Its contents changed
    resized.observe(bubble);
    bubble.addEventListener("toggle", toggled);
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    return () => {
      resized.disconnect();
      bubble.removeEventListener("toggle", toggled);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, []);

  return (
    <>
      <button ref={buttonRef} type="button" popovertarget={id} {...button} />
      <div
        ref={bubbleRef}
        id={id}
        popover="auto"
        className="lb bb"
        role="dialog"
        aria-labelledby={titleId}
        style={colors ? { "--art-1": colors[0], "--art-2": colors[1] } : undefined}
      >
        {children}
      </div>
    </>
  );
}
