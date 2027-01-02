import browserStore from "./browserStore";
import firstUnseen from "./firstUnseen";

// What the top of Discover has already shown this visitor, by album or song ID, so each visit opens on something else.
const MOST = 300;
const seen = browserStore("seenTop", [], (saved) => Array.isArray(saved) && saved.every((id) => typeof id === "string"));

export const rememberSeen = (id) => {
  if (seen.get().at(-1) !== id) seen.set([...seen.get().filter((other) => other !== id), id].slice(-MOST));
};

// Where to open a list of IDs.
export const openAt = (ids) => firstUnseen(ids, seen.get());
