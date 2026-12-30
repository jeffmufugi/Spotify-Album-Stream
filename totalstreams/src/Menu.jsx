import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useIsAdmin } from "./account";
import { canBend, drawBend } from "./glass";
import SectionNav from "./SectionNav";

const GLIDE = "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)";
const SAMPLE = "/admin?sample"; // The design with made-up numbers, while testing on this computer
const YOURS = ["/playlists", "/match"]; // Reached from the visitor's own page
let last = null; // Where the line was. Every page draws its own menu, so this carries it over.

export default function MenuBar() {
  const menu = useRef(null);
  const line = useRef(null);
  const [bend, setBend] = useState(null); // The glass's size and edge, where the browser can bend it
  const { pathname } = useLocation();
  const isAdmin = useIsAdmin();
  const isSample = import.meta.env.DEV && !isAdmin && pathname === "/admin"; // Only on the page itself
  const hasAdmin = isAdmin || isSample;

  // Puts the line on the glass's edge, over a link's word, or over the current page's. Pages outside the menu have none.
  const moveTo = (link, glide = true) => {
    const target = link ?? menu.current.querySelector(".active");
    let next = last?.replace(/scaleX\(.*\)/, "scaleX(0)") ?? "scaleX(0)";
    if (target) {
      const word = document.createRange();
      word.selectNodeContents(target);
      const { left, width } = word.getBoundingClientRect();
      next = `translateX(${left - menu.current.getBoundingClientRect().left}px) scaleX(${width / 100})`;
    }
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
  }, [pathname, hasAdmin]);

  useEffect(() => {
    if (!canBend) return undefined;
    const observer = new ResizeObserver(() => {
      const { offsetWidth: width, offsetHeight: height } = menu.current ?? {};
      if (width) setBend({ width, height, url: drawBend(width, height) });
    });
    observer.observe(menu.current);
    return () => observer.disconnect();
  }, []);

  const follow = (event) => event.pointerType === "mouse" && moveTo(event.target.closest("a"));

  return (
    <>
      <SectionNav />
      <nav ref={menu} className={`menu-bar ${hasAdmin ? "has-admin" : ""}`} onPointerOver={follow} onPointerLeave={() => moveTo()}>
        <span className={`menu-glass ${bend ? "can-bend" : ""}`} />
        <span className="menu-rim"><span ref={line} className="menu-line" style={{ transform: "scaleX(0)" }} /></span>
        <NavLink to="/" end>Discover</NavLink>
        <NavLink to="/culture">Culture</NavLink>
        <NavLink to="/you" className={({ isActive }) => (isActive || YOURS.includes(pathname) ? "active" : undefined)}>You</NavLink>
        <NavLink to="/vs">Versus</NavLink>
        <NavLink to="/search">Search</NavLink>
        {hasAdmin && (
          <NavLink to={isSample ? SAMPLE : "/admin"} className={({ isActive }) => `menu-admin ${isActive ? "active" : ""}`}>
            <span className="menu-rim"><span className="menu-line" /></span>
            <span className="txtx1">Admin</span>
          </NavLink>
        )}
      </nav>
      {bend && (
        <svg className="menu-bend" width="0" height="0" aria-hidden="true">
          <filter id="menu-bend" x="0" y="0" width={bend.width} height={bend.height} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={bend.url} x="0" y="0" width={bend.width} height={bend.height} preserveAspectRatio="none" result="edge" />
            <feDisplacementMap in="SourceGraphic" in2="edge" scale="46" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
    </>
  );
}
