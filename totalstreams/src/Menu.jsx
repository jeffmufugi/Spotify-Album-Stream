import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import SectionNav from "./SectionNav";

const GLIDE = "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)";
const YOURS = ["/playlists", "/match"]; // Reached from the visitor's own page
let last = null; // Where the line was. Every page draws its own menu, so this carries it over.

export default function MenuBar() {
  const menu = useRef(null);
  const line = useRef(null);
  const { pathname } = useLocation();

  // Puts the line over a link, or over the current page's. Pages outside the menu have none.
  const moveTo = (link, glide = true) => {
    const target = link ?? menu.current.querySelector(".active");
    const next = target
      ? `translateX(${target.offsetLeft}px) scaleX(${target.offsetWidth / 100})`
      : last?.replace(/scaleX\(.*\)/, "scaleX(0)") ?? "scaleX(0)";
    const canGlide = glide && last && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    line.current.style.transition = canGlide ? GLIDE : "none";
    line.current.style.transform = next;
    last = next;
  };

  useEffect(() => {
    if (last) {
      line.current.style.transform = last;
      line.current.getBoundingClientRect(); // Starts the glide from there
    }
    moveTo();
    // The links move when the window or the font changes.
    let isFirst = true;
    const observer = new ResizeObserver(() => {
      if (!isFirst && menu.current) moveTo(null, false); // Not while the page is leaving
      isFirst = false;
    });
    observer.observe(menu.current);
    for (const link of menu.current.querySelectorAll("a")) observer.observe(link);
    return () => observer.disconnect();
  }, [pathname]);

  const follow = (event) => event.pointerType === "mouse" && moveTo(event.target.closest("a"));

  return (
    <>
      <SectionNav />
      <nav ref={menu} className="menu-bar" onPointerOver={follow} onPointerLeave={() => moveTo()}>
        <NavLink to="/" end>Discover</NavLink>
        <NavLink to="/culture">Culture</NavLink>
        <NavLink to="/search">Search</NavLink>
        <NavLink to="/vs">Versus</NavLink>
        <NavLink to="/you" className={({ isActive }) => (isActive || YOURS.includes(pathname) ? "active" : undefined)}>You</NavLink>
        <span ref={line} className="menu-line" style={{ transform: "scaleX(0)" }} />
      </nav>
    </>
  );
}
