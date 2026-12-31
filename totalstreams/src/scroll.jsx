import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { countPage } from './count';

const PATIENCE = 4000; // How long to wait for a page to load down to where the visitor was
const TAKEOVER = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
const places = new Map(); // How far down each page of this visit was, by its place in the history

// Opening a page starts at its top. Going back or forward returns to where the visitor was on it.
function ScrollToTop() {
  const { pathname, search, key } = useLocation();
  const type = useNavigationType();
  const shown = useRef(null); // The address before this one

  // The browser's own try comes before the page has loaded.
  useEffect(() => {
    window.history.scrollRestoration = 'manual';
  }, []);

  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = { pathname, search };
    const isSamePage = before?.pathname === pathname && (type === 'REPLACE' || before.search === search);
    const place = type === 'POP' ? places.get(key) ?? 0 : 0;

    let frame;
    let isReturning = false;
    const stop = () => {
      cancelAnimationFrame(frame);
      isReturning = false;
      for (const event of TAKEOVER) window.removeEventListener(event, stop);
    };
    const remember = () => {
      if (!isReturning) places.set(key, window.scrollY);
    };

    if (place > 0) {
      const start = performance.now();
      isReturning = true;
      for (const event of TAKEOVER) window.addEventListener(event, stop, { passive: true });
      const go = () => {
        window.scroll({ top: place, left: 0, behavior: 'instant' });
        // Checked a frame later, as a box that takes the focus can pull the page back up.
        frame = requestAnimationFrame(() => {
          if (Math.abs(window.scrollY - place) < 2 || performance.now() - start > PATIENCE) stop();
          else go();
        });
      };
      go();
    } else if (!isSamePage) {
      window.scroll({ top: 0, left: 0, behavior: 'instant' });
    }
    if (!isReturning) places.set(key, window.scrollY);

    window.addEventListener('scroll', remember, { passive: true });
    return () => {
      stop();
      window.removeEventListener('scroll', remember);
    };
  }, [pathname, search, key, type]);

  useEffect(() => countPage(pathname), [pathname]);

  return null;
}

export default ScrollToTop;
