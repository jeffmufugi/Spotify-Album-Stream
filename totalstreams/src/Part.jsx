import { useEffect, useRef } from "react";
import { countSection } from "./count";

// A part of Discover or Culture, which counts whether it's seen and whether anything in it is tapped (see count.js).
export default function Part({ name, children }) {
  const part = useRef(null);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      countSection("seen", name);
      observer.disconnect();
    }, { rootMargin: "-30% 0px" }); // Well into the screen, not just its edge
    observer.observe(part.current);
    return () => observer.disconnect();
  }, [name]);
  const use = ({ target }) => target.closest("a, button, select") && countSection("used", name);
  return <div ref={part} onClickCapture={use}>{children}</div>;
}
