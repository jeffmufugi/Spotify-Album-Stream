import { useState } from "react";
import { createPortal } from "react-dom";
import Reader from "./Reader";

// The pop-up for concerts: `open(show)` shows one of `shows`, with the rest beside it, and `popUp` goes on the
// page. It sits outside the lists of shows, whose styles would change it.
export default function useShowPopUp(shows) {
  const [opened, setOpened] = useState(null);
  const open = (show) => {
    // Kept as they were, since taking a saved show off its list mustn't take it out of the pop-up.
    const items = shows.map((item) => ({ ...item, title: `${item.artist} at ${item.venue}` }));
    setOpened({ items, first: items.find(({ id }) => id === show.id) });
  };
  return {
    open,
    popUp: opened && createPortal(<Reader kind="shows" {...opened} onClose={() => setOpened(null)} />, document.querySelector(".ap")),
  };
}
