import { useSyncExternalStore } from "react";

const wide = window.matchMedia("(min-width: 1000px)");
const middle = window.matchMedia("(min-width: 600px)");
const subscribe = (changed) => {
  for (const query of [wide, middle]) query.addEventListener("change", changed);
  return () => {
    for (const query of [wide, middle]) query.removeEventListener("change", changed);
  };
};

// How much room the page has: "wide", "middle" or "small".
export default function useSize() {
  return useSyncExternalStore(subscribe, () => (wide.matches ? "wide" : middle.matches ? "middle" : "small"));
}
