import { useEffect, useRef, useState } from "react";
import browserStore from "./browserStore";
import "./SectionNav.css";

// What the bubble calls each section, by the start of its heading. Headings not listed here, such as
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

// Whether this browser has shown the names by itself, which happens once ever. Phones never do: it would cover the headline.
const introduced = browserStore("sectionsIntroduced", false, (saved) => typeof saved === "boolean");
const isPhone = () => matchMedia("(hover: none), (max-width: 760px)").matches;

// A slim glass strip in the left margin with a tick for each of the page's sections. It opens to
// show their names, and picking one glides to it.
export default function SectionNav() {
  const nav = useRef(null);
  const jump = useRef(null); // stops the jump under way
  const [sections, setSections] = useState([]);
  const [current, setCurrent] = useState("Top");
  const [isOpen, setOpen] = useState(false);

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

  // Which section is being read.
  useEffect(() => {
    let frame;
    const read = () => {
      frame = undefined;
      if (jump.current) return; // It already shows where it is going
      const line = window.innerHeight * 0.35;
      const passed = sections.filter(({ element }) => element.getBoundingClientRect().top < line);
      const isAtEnd = window.scrollY > 0 && window.scrollY >= lowest() - 2;
      setCurrent(window.scrollY < 40 ? "Top" : (isAtEnd ? sections : passed).at(-1)?.name ?? "Top");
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

  // Shows the names for a moment on the first visit, so people know what it is.
  const isEmpty = sections.length < 2;
  useEffect(() => {
    if (isEmpty || introduced.get() || isPhone()) return;
    const open = setTimeout(() => setOpen(true), 700);
    const close = setTimeout(() => {
      introduced.set(true);
      setOpen(false);
    }, 3000);
    return () => {
      clearTimeout(open);
      clearTimeout(close);
    };
  }, [isEmpty]);

  // A tap elsewhere or Escape closes it.
  useEffect(() => {
    if (!isOpen) return;
    const leave = (event) => {
      if (event.key ? event.key === "Escape" : !nav.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("keydown", leave);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("keydown", leave);
    };
  }, [isOpen]);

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
  const hover = (isOver) => (event) => event.pointerType === "mouse" && setOpen(isOver);

  // On a touch screen the first tap opens it, and the next one picks a section.
  const pick = ({ name, element }) => {
    if (!isOpen) return setOpen(true);
    goTo(name, element);
    if (!matchMedia("(hover: hover)").matches) setOpen(false);
  };

  return (
    <nav
      ref={nav}
      className={`sn ${isOpen ? "is-open" : ""}`}
      aria-label="On this page"
      onPointerEnter={hover(true)}
      onPointerLeave={hover(false)}
      onFocus={(event) => event.target.matches(":focus-visible") && setOpen(true)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
    >
      <div className="sn-list">
        {items.map((item, index) => (
          <button key={item.name} type="button" style={{ "--i": index }} aria-current={item.name === current || undefined} onClick={() => pick(item)}>
            <span className="sn-tick" />
            <span className="sn-name">{item.name}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
