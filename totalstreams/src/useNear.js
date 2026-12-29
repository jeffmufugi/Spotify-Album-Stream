import { useCallback, useRef, useState } from "react";

// Tells when the visitor has scrolled near an element, for loading things only when needed.
// Give the element the returned ref. It starts over when `key` changes.
export default function useNear(key) {
  const [seenKey, setSeenKey] = useState(null);
  const observer = useRef(null);

  const ref = useCallback(
    (element) => {
      observer.current?.disconnect();
      if (!element) return;
      observer.current = new IntersectionObserver(
        ([entry]) => entry.isIntersecting && setSeenKey(key),
        { rootMargin: "100px" }
      );
      observer.current.observe(element);
    },
    [key]
  );

  return [ref, seenKey === key];
}
