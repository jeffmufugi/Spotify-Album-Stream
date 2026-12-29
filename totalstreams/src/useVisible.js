import { useCallback, useRef, useState } from "react";

// Tells whether most of an element is on screen. Give the element the returned ref.
export default function useVisible() {
  const [isVisible, setVisible] = useState(false);
  const observer = useRef(null);
  const ref = useCallback((element) => {
    observer.current?.disconnect();
    if (!element) return setVisible(false);
    observer.current = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.6 });
    observer.current.observe(element);
  }, []);
  return [ref, isVisible];
}
