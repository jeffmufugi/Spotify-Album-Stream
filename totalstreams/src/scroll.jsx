import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { countPage } from './count';

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scroll({
      top: 0,
      left: 0,
      behavior:"instant" // Smooth scrolling effect
    });
  }, [pathname, search]);

  useEffect(() => countPage(pathname), [pathname]);

  return null;
}

export default ScrollToTop;