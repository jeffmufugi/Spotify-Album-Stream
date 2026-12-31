import { useEffect, useRef, useState } from "react";
import "./SectionNav.css";

// What the strip calls each section, by the start of its heading. Headings not listed here, such as
// the numbers at the top of a page, are left out. A section without a fitting heading can set
// data-nav to its name instead.
const NAMES = [
  // Discover
  ["new releases", "New"],
  ["trending songs", "Trending"],
  ["popular albums", "Popular"],
  ["most streamed songs", "Top songs"],
  ["most streamed albums", "Top albums"],
  // Albums, artists and versus
  ["tracklist", "Tracks"],
  ["biggest song", "Stats"],
  ["more from", "More albums"],
  ["top songs", "Top songs"],
  ["most listeners in", "Cities"],
  ["latest release", "Latest"],
  ["on tour", "Tour"],
  ["upcoming shows", "Tour"],
  ["next show", "Tour"],
  ["music videos", "Videos"],
  ["trending music videos", "Top videos"],
  ["top videos", "Videos"],
  ["albums", "Albums"],
  ["trending artists", "Artists"],
  ["or jump into one", "Matchups"],
  // Culture
  ["top stories", "Stories"],
  ["watch", "Watch"],
  ["listen", "Listen"],
  ["headlines", "Headlines"],
  // You, playlists and matches
  ["start with these", "Start"],
  ["who do you listen to", "Artists"],
  ["new for you", "New"],
  ["shows for you", "Shows"],
  ["songs for you", "Songs"],
  ["your taste", "Taste"],
  ["jump back in", "Recent"],
  ["your library", "Library"],
  ["friends", "Friends"],
  ["songs", "Songs"],
  ["add a song", "Add"],
  ["artists you both like", "Artists"],
  ["you both saved", "In common"],
  ["steal from", "Steal"],
  ["songs for", "Songs"],
  ["they'd probably", "Artists"],
  ["you'd probably", "Artists"],
  ["you two", "You two"],
];
const GAP = 24; // kept above a section after jumping to it
const SETTLE = 1200; // how long to hold on to it while the sections around it load

const nameOf = (heading) => {
  if (heading.dataset.nav) return heading.dataset.nav;
  const text = heading.textContent.trim().toLowerCase().replace(/^.*'s (?=top songs)/, "");
  return NAMES.find(([start]) => text.startsWith(start))?.[1];
};

// The page's sections in order: [{ name, element }]. Of two with the same name, the first.
function findSections() {
  const found = new Map();
  for (const element of document.querySelectorAll(".ap h2:not(.ap-title), .ap [data-nav]")) {
    const name = element.getClientRects().length > 0 && nameOf(element);
    if (name && !found.has(name)) found.set(name, element);
  }
  return [...found].map(([name, element]) => ({ name, element }));
}

const lowest = () => document.documentElement.scrollHeight - window.innerHeight;
const topOf = (element) => (element ? element.getBoundingClientRect().top + window.scrollY - GAP : 0);

const AT_TOP = 40; // Scrolled less than this counts as the top of the page
const TURN = 24; // How far to scroll one way before the strip folds or opens
const MORPH = 600; // About as long as it takes to fold or open

// A slim strip of glass above the menu with the names of the page's sections. Picking one glides to it.
// Reading on folds it into the current section's name. Scrolling back, tapping or pointing at it opens it.
export default function SectionNav() {
  const list = useRef(null);
  const jump = useRef(null); // stops the jump under way
  const [sections, setSections] = useState([]);
  const [current, setCurrent] = useState("Top");
  const [isOpen, setOpen] = useState(true);

  // Sections come and go as they load.
  useEffect(() => {
    let timer;
    const look = () => {
      timer = undefined;
      const next = findSections();
      setSections((before) =>
        before.length === next.length && before.every(({ name, element }, i) => name === next[i].name && element === next[i].element)
          ? before
          : next
      );
    };
    const soon = () => {
      timer ??= setTimeout(look, 150);
    };
    look();
    const observer = new MutationObserver(soon);
    observer.observe(document.getElementById("root"), { childList: true, subtree: true });
    window.addEventListener("resize", soon);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener("resize", soon);
    };
  }, []);

  // Which section is being read, and which way the page is going.
  useEffect(() => {
    let frame;
    let turned = window.scrollY; // Where it last changed direction
    let last = turned;
    let isDown = false;
    const read = () => {
      frame = undefined;
      const at = window.scrollY;
      if ((at > last) !== isDown && at !== last) {
        isDown = at > last;
        turned = last;
      }
      last = at;
      if (jump.current) {
        turned = at; // It already shows where it is going, and stays as it is
        return;
      }
      if (at < AT_TOP || turned - at > TURN) setOpen(true);
      else if (at - turned > TURN) setOpen(false);
      const line = window.innerHeight * 0.35;
      const passed = sections.filter(({ element }) => element.getBoundingClientRect().top < line);
      const isAtEnd = at > 0 && at >= lowest() - 2;
      setCurrent(at < AT_TOP ? "Top" : (isAtEnd ? sections : passed).at(-1)?.name ?? "Top");
    };
    const soon = () => {
      frame ??= requestAnimationFrame(read);
    };
    soon();
    window.addEventListener("scroll", soon, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", soon);
    };
  }, [sections]);

  useEffect(() => () => jump.current?.(), []);

  // Keeps the current name in the middle when there are more than fit, also while the strip changes size.
  const isEmpty = sections.length < 2;
  useEffect(() => {
    if (isEmpty) return undefined;
    const start = performance.now();
    const from = list.current.scrollLeft;
    let frame;
    const step = (now) => {
      const box = list.current;
      const name = box.querySelector("[aria-current]");
      if (!name) return;
      const to = Math.max(0, Math.min(name.offsetLeft + name.offsetWidth / 2 - box.clientWidth / 2, box.scrollWidth - box.clientWidth));
      const part = Math.min(1, Math.max(0, now - start) / MORPH);
      box.scrollLeft = from + (to - from) * (1 - (1 - part) ** 3);
      if (part < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const stop = () => cancelAnimationFrame(frame); // A finger on it takes over
    const box = list.current;
    box.addEventListener("touchstart", stop, { passive: true });
    box.addEventListener("wheel", stop, { passive: true });
    return () => {
      stop();
      box.removeEventListener("touchstart", stop);
      box.removeEventListener("wheel", stop);
    };
  }, [current, isOpen, isEmpty]);

  // Glides to a section. The target is measured on every frame, because sections above it can load
  // on the way and push it down. Any scroll, tap or key by the visitor takes over.
  const goTo = (name, element) => {
    jump.current?.();
    setCurrent(name);
    const from = window.scrollY;
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const length = isStill ? 0 : Math.min(1000, 450 + Math.abs(topOf(element) - from) / 8);
    const start = performance.now();
    let frame;
    const stop = () => {
      cancelAnimationFrame(frame);
      for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) window.removeEventListener(type, stop);
      jump.current = null;
    };
    const step = (now) => {
      if (element && !element.isConnected) return stop();
      const part = length ? Math.min(1, Math.max(0, now - start) / length) : 1;
      const eased = 1 - (1 - part) ** 4;
      const to = Math.max(0, Math.min(topOf(element), lowest()));
      const next = from + (to - from) * eased;
      if (Math.abs(next - window.scrollY) >= 1) window.scrollTo({ top: next, behavior: "instant" });
      if (now - start > length + SETTLE) return stop();
      frame = requestAnimationFrame(step);
    };
    for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) window.addEventListener(type, stop, { passive: true });
    jump.current = stop;
    frame = requestAnimationFrame(step);
  };

  if (isEmpty) return null; // Nothing to jump between

  const items = [{ name: "Top" }, ...sections];
  const place = Math.max(0, items.findIndex(({ name }) => name === current));
  const pick = ({ name, element }) => (isOpen ? goTo(name, element) : setOpen(true));
  const leave = () => window.scrollY >= AT_TOP && !jump.current && setOpen(false);

  return (
    <nav
      className={`sn ${isOpen ? "is-open" : ""}`}
      aria-label="On this page"
      onPointerEnter={(event) => event.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && leave()}
      onFocus={(event) => event.target.matches(":focus-visible") && setOpen(true)}
    >
      <div ref={list} className="sn-list">
        {items.map((item, index) => (
          <button
            key={item.name}
            type="button"
            aria-current={index === place ? "true" : undefined}
            aria-label={isOpen ? undefined : `${item.name}, ${index + 1} of ${items.length}. Show all sections`}
            tabIndex={isOpen || index === place ? undefined : -1}
            onClick={() => pick(item)}
          >
            <span>{item.name}</span>
          </button>
        ))}
        <span className="sn-place" aria-hidden="true">{place + 1}/{items.length}</span>
      </div>
    </nav>
  );
}
