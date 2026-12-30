// When the visitor was last on their page, before this visit. Coming back within an hour is the same visit.
const KEY = "lastVisit";
const HOUR = 60 * 60 * 1000;
let before;

export const visitBefore = () => {
  if (before !== undefined) return before;
  before = null;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    const isSame = Date.now() - saved?.at < HOUR;
    before = (isSame ? saved.before : saved?.at) ?? null;
    localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), before }));
  } catch {
    // Storage is full or off
  }
  return before;
};

// The same, for other pages: looking there doesn't count as a visit.
export const lastSeen = () => {
  if (before) return before;
  try {
    return JSON.parse(localStorage.getItem(KEY))?.at ?? null;
  } catch {
    return null;
  }
};
