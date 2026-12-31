import { useEffect } from "react";

const SITE = "Euphonia";

// Names the browser tab after what the page is about. Without a title yet, it's just the site's name.
export default function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE}` : SITE;
  }, [title]);
}
