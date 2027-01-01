import { useEffect, useLayoutEffect, useRef, useState } from "react";

const OFF = 18; // How far from the pointer's tip the cover hangs, so it never hides what's pointed at
const EASE = 0.2; // How much of the way it goes each frame
const BACK = 0.16; // This much of the left side leads back
const SWIPE = 40; // How far two fingers go on a trackpad for one step
const QUIET = 120; // A trackpad glides on after the fingers lift. This long without a move, and it's over.
const TAKEN = "a, button, input, select, ol, .dh-links, .dh-lists, .dh-rate"; // Not blank, and neither is the space between them

const ROOM = 12; // Kept free between the cover and the words

// Whether the cover would touch words or buttons, with its corner at `x`, `y` on the screen.
function isInTheWay(box, cover, x, y) {
  const right = x + cover.offsetWidth + ROOM;
  const bottom = y + cover.offsetHeight + ROOM;
  const touches = (rect) => rect.width > 0 && rect.left < right && rect.right > x - ROOM && rect.top < bottom && rect.bottom > y - ROOM;
  if ([...box.querySelectorAll(".dh-lists, .dh-links, .dh-rate, .dh-next")].some((part) => touches(part.getBoundingClientRect()))) return true;
  const walker = document.createTreeWalker(box.querySelector(".dh-flick"), NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    range.selectNodeContents(walker.currentNode);
    if ([...range.getClientRects()].some(touches)) return true;
  }
  return false;
}

const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// The next cover, small, waits in the blank part of a slideshow. It comes along with the mouse where it has room, and
// never covers words. A click on anything blank, or on plain words, brings it in. So do a swipe on a trackpad and the arrow keys, and those go back too.
// `area` is the ref of the slideshow, `.dh-info` in it holds the blank part, and `.dh-spot` is where the cover waits.
// `step` gets 1 or -1, and where the small cover is. Put the result in `.dh-info`.
export default function useNextCover({ area, index, next, previous, step }) {
  const button = useRef(null);
  const picture = useRef(null);
  const [isLeft, setBack] = useState(false);
  const isBack = isLeft && index > 0;
  const latest = useRef();
  const last = useRef(null); // The mouse's last move over something blank
  const again = useRef(null);
  const place = useRef({ x: 0, y: 0, mouse: null, frame: 0, isPlaced: false });
  const go = (by) => step(by, picture.current.getBoundingClientRect());
  useLayoutEffect(() => {
    latest.current = { index, go };
  });

  // Goes to the mouse, or to where it waits.
  const glide = useRef(() => {
    const now = place.current;
    if (now.frame) return;
    const move = () => {
      now.frame = 0;
      const info = button.current?.parentElement;
      if (!info) return;
      let to = now.mouse;
      if (!to) {
        to = { x: 0, y: 0 };
        // Not its place on the screen, as it slides in with the words around it
        for (let at = info.querySelector(".dh-spot"); at && at !== info; at = at.offsetParent) {
          to.x += at.offsetLeft;
          to.y += at.offsetTop;
        }
      }
      const isThere = !now.isPlaced || isStill() || Math.hypot(to.x - now.x, to.y - now.y) < 0.5;
      now.x = isThere ? to.x : now.x + (to.x - now.x) * EASE;
      now.y = isThere ? to.y : now.y + (to.y - now.y) * EASE;
      now.isPlaced = true;
      button.current.style.transform = `translate(${now.x}px, ${now.y}px)`;
      if (!isThere) now.frame = requestAnimationFrame(move);
    };
    now.frame = requestAnimationFrame(move);
  }).current;

  useEffect(() => {
    const now = place.current;
    const resized = new ResizeObserver(glide);
    resized.observe(button.current.parentElement);
    resized.observe(area.current.querySelector(".dh-flick"));
    return () => {
      resized.disconnect();
      cancelAnimationFrame(now.frame);
      now.frame = 0;
    };
  }, [area, glide]);

  // Another slide can have a longer title.
  useEffect(() => {
    glide();
    again.current?.(); // Its words can be where the cover hangs
  }, [index, glide]);

  useEffect(() => {
    const box = area.current;
    const info = button.current.parentElement;
    const isBlank = ({ target }) => info.contains(target) && !target.closest(TAKEN);
    // Nothing comes before the first, so there everything leads on.
    const leadsBack = ({ clientX }) => {
      const { left, width } = info.getBoundingClientRect();
      return latest.current.index > 0 && clientX < left + width * BACK;
    };

    const rest = () => {
      last.current = null;
      place.current.mouse = null;
      button.current.classList.remove("is-along");
      info.classList.remove("leads-back");
      setBack(false);
      glide();
    };
    const follow = (event) => {
      if (event.pointerType !== "mouse") return;
      if (isStill() || event.buttons || !isBlank(event)) return rest();
      last.current = event;
      const { left, top } = info.getBoundingClientRect();
      const x = event.clientX + OFF;
      const y = event.clientY + OFF;
      const hasRoom = !isInTheWay(info, button.current, x, y);
      place.current.mouse = hasRoom ? { x: x - left, y: y - top } : null;
      button.current.classList.toggle("is-along", hasRoom);
      const isBack = leadsBack(event);
      info.classList.toggle("leads-back", isBack);
      setBack(isBack);
      glide();
    };

    // Quick clicks shouldn't select words. Dragging over them still does, and that isn't a click.
    const press = (event) => event.detail > 1 && isBlank(event) && event.preventDefault();
    const click = (event) => {
      if (!isBlank(event) || !getSelection().isCollapsed) return;
      latest.current.go(event.pointerType === "mouse" && leadsBack(event) ? -1 : 1); // A finger swipes back instead
    };

    let far = 0;
    let isDone = false;
    let quiet;
    const wheel = (event) => {
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault(); // Or the browser leaves the page
      clearTimeout(quiet);
      quiet = setTimeout(() => {
        far = 0;
        isDone = false;
      }, QUIET);
      far += event.deltaX;
      if (isDone || Math.abs(far) < SWIPE) return;
      isDone = true;
      latest.current.go(Math.sign(far));
    };

    const key = (event) => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!by || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.target !== document.body && !box.contains(event.target)) return;
      if (document.querySelector("dialog[open], :popover-open")) return;
      if (box.getBoundingClientRect().bottom < innerHeight / 2) return; // Scrolled past it
      event.preventDefault();
      latest.current.go(by);
    };

    // What was under the mouse left with the slide before.
    again.current = () => {
      if (!last.current) return;
      const { clientX, clientY } = last.current;
      follow({ clientX, clientY, pointerType: "mouse", buttons: 0, target: document.elementFromPoint(clientX, clientY) ?? document.body });
    };
    box.addEventListener("pointermove", follow);
    box.addEventListener("pointerleave", rest);
    box.addEventListener("mousedown", press);
    box.addEventListener("click", click);
    box.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", key);
    return () => {
      clearTimeout(quiet);
      box.removeEventListener("pointermove", follow);
      box.removeEventListener("pointerleave", rest);
      box.removeEventListener("mousedown", press);
      box.removeEventListener("click", click);
      box.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
    };
  }, [area, glide]);

  const shown = isBack ? previous : next;
  return (
    <button ref={button} type="button" className={`dh-lead ${isBack ? "is-back" : ""}`} aria-label={`Next: ${next.name} by ${next.artist}`} aria-keyshortcuts="ArrowRight" onClick={() => go(1)}>
      <span ref={picture} className="dh-lead-cover"><img key={shown.id} src={shown.image} alt="" /></span>
      <span className="dh-lead-word">
        {isBack ? "back" : "next"}
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 6h10M7 2l4 4-4 4" /></svg>
      </span>
    </button>
  );
}
