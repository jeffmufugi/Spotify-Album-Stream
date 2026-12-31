import { songKey } from "./appleMusic";
import browserStore from "./browserStore";

// The songs "In your lane" already had on, so they don't come back: hearing the same few again is what people
// like least about recommendations. The oldest are forgotten, and may be shown again.
const MOST = 500;
const store = browserStore("laneHeard", [], (saved) => Array.isArray(saved) && saved.every((key) => typeof key === "string"));
const keyOf = ({ name, artist }) => `${songKey(name)} ${artist}`;

export const rememberHeard = (song) => {
  const key = keyOf(song);
  if (store.get()[0] !== key) store.set([key, ...store.get().filter((other) => other !== key)].slice(0, MOST));
};
export const notHeard = () => {
  const heard = new Set(store.get());
  return (song) => !heard.has(keyOf(song));
};
