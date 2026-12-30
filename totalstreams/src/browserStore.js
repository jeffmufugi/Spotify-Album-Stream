import { useSyncExternalStore } from "react";

// A value kept in the visitor's browser, so there's no account and no server. Every part of the page
// that uses it, and other open tabs, follow its changes.
export default function browserStore(key, empty, isValid) {
  const listeners = new Set();
  const read = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return isValid(saved) ? saved : empty;
    } catch {
      return empty;
    }
  };
  let state = read();
  const tell = () => listeners.forEach((listener) => listener());
  window.addEventListener("storage", (event) => {
    if (event.key !== key && event.key !== null) return;
    state = read();
    tell();
  });
  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const get = () => state;
  return {
    get,
    subscribe,
    set: (next) => {
      state = next;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Storage is full or off: it lasts until the page closes
      }
      tell();
    },
    use: () => useSyncExternalStore(subscribe, get),
  };
}
