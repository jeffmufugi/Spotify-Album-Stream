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
