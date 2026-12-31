import { useEffect, useRef, useState } from "react";
import "./SectionNav.css";

// What the bubble calls each section, by the start of its heading. Headings not listed here, such as
// the numbers at the top of a page, are left out. A section without a fitting heading can set
// data-nav to its name instead.
const NAMES = [
  // Discover
  ["new releases", "New"],
  ["charts", "Charts"],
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

// What closes a section's long list, while it's open: its own "show less", marked with data-fold.
const foldOf = (element) => element?.closest("section")?.querySelector('[data-fold][aria-expanded="true"]') ?? null;

const lowest = () => document.documentElement.scrollHeight - window.innerHeight;
const topOf = (element) => (element ? element.getBoundingClientRect().top + window.scrollY - GAP : 0);

const MORPH = 600; // About as long as it takes to fold or open
const SOON = 350; // Until the names are in place, a click can't pick one by accident
const GRACE = 200; // How long the mouse can slip off before it folds
const SHOWN = 500; // How long it shows what was picked
const IDLE = 4000; // Left alone this long, it folds
const FOLD = 700; // About as long as it takes to glide back to where a section starts
const AWAY = 8; // Scrolling this far folds it

// A small glass title above the menu: the section being read. Pointing at it or tapping it opens it into a strip
// with the names of all the page's sections, end to end, and picking one glides there. Scrolling never opens it.
export default function SectionNav() {
  const nav = useRef(null);
  const list = useRef(null);
  const folding = useRef(null);
  const openedAt = useRef(0);
  const jump = useRef(null); // stops the jump under way
  const [sections, setSections] = useState([]);
  const [current, setCurrent] = useState("Top");
  const [isOpen, setOpen] = useState(false);
  const [folds, setFolds] = useState(""); // The sections with a long list open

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
      setFolds(next.filter(({ element }) => foldOf(element)).map(({ name }) => name).join());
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
    window.addEventListener("resize", soon);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
    };
  }, [sections]);

  useEffect(() => () => jump.current?.(), []);

  useEffect(() => () => clearTimeout(folding.current), []);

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

  // A tap elsewhere, Escape or scrolling folds it, and so does leaving it alone. Not for someone on the keyboard.
  useEffect(() => {
    if (!isOpen) return;
    const leave = (event) => {
      if (event.key ? event.key === "Escape" : !nav.current?.contains(event.target)) setOpen(false);
    };
    const from = window.scrollY;
    const move = () => !jump.current && Math.abs(window.scrollY - from) > AWAY && setOpen(false);
    let timer;
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(() => !nav.current?.querySelector(":focus-visible") && setOpen(false), IDLE);
    };
    wait();
    const strip = nav.current;
    strip?.addEventListener("pointermove", wait);
    strip?.addEventListener("scroll", wait, true); // Its names, sideways
    window.addEventListener("scroll", move, { passive: true });
    document.addEventListener("pointerdown", leave);
    document.addEventListener("keydown", leave);
    return () => {
      clearTimeout(timer);
      strip?.removeEventListener("pointermove", wait);
      strip?.removeEventListener("scroll", wait, true);
      window.removeEventListener("scroll", move);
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
  const place = Math.max(0, items.findIndex(({ name }) => name === current));
  const open = () => {
    clearTimeout(folding.current);
    if (isOpen) return;
    openedAt.current = performance.now();
    setOpen(true);
  };
  const foldIn = (time) => {
    clearTimeout(folding.current);
    folding.current = setTimeout(() => setOpen(false), time);
  };
  const pick = (event, { name, element }) => {
    if (!isOpen) return open();
    if (event.detail && performance.now() - openedAt.current < SOON) return; // detail is 0 from the keyboard
    goTo(name, element);
    foldIn(SHOWN);
  };

  // Back to where the section starts first, so the list closes below what's on the screen.
  const canFold = folds.split(",").includes(current);
  const fold = () => {
    const { element } = sections.find(({ name }) => name === current);
    goTo(current, element);
    setFolds("");
    setTimeout(() => foldOf(element)?.click(), FOLD);
  };

  return (
    <div className="sn-dock">
      <nav
        ref={nav}
        className={`sn ${isOpen ? "is-open" : ""}`}
        aria-label="On this page"
        onPointerEnter={(event) => event.pointerType === "mouse" && open()}
        onPointerLeave={(event) => event.pointerType === "mouse" && foldIn(GRACE)}
        onFocus={(event) => event.target.matches(":focus-visible") && open()}
        onBlur={(event) => event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
      >
        <div ref={list} className="sn-list">
          {items.map((item, index) => (
            <button
              key={item.name}
              type="button"
              aria-current={index === place ? "true" : undefined}
              aria-label={isOpen ? undefined : `${item.name}, ${index + 1} of ${items.length}. Show all sections`}
              tabIndex={isOpen || index === place ? undefined : -1}
              onClick={(event) => pick(event, item)}
            >
              <span>{item.name}</span>
            </button>
          ))}
          <span className="sn-place" aria-hidden="true">{place + 1}/{items.length}</span>
        </div>
      </nav>
      {canFold && !isOpen && (
        <button type="button" className="sn-fold" aria-label={`Close the list in ${current}`} title="Show less" onClick={fold}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 10 8 5.5l4.5 4.5" /></svg>
        </button>
      )}
    </div>
  );
}
