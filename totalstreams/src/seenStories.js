import browserStore from "./browserStore";

// Which stories the visitor's browser has shown, and which they opened, so Culture can start with what's new
// to them. Coming back within an hour is the same visit.
const HOUR = 60 * 60 * 1000;
const isList = (list) => Array.isArray(list) && list.every((url) => typeof url === "string");
const seen = browserStore("seenStories", { at: 0, urls: [], before: null }, (saved) => Number.isFinite(saved?.at) && isList(saved.urls) && (saved.before === null || isList(saved.before?.urls)));
const opened = browserStore("openedStories", [], isList);

// What earlier visits showed: { at, urls }, or null on the first one.
export const startVisit = () => {
  const { at, urls, before } = seen.get();
  if (Date.now() - at < HOUR) return before;
  const last = urls.length > 0 ? { at, urls } : null;
  seen.set({ at: Date.now(), urls, before: last });
  return last;
};
export const rememberShown = (stories) => {
  const { urls, before } = seen.get();
  seen.set({ at: Date.now(), urls: [...new Set([...stories.map(({ url }) => url), ...urls])].slice(0, 300), before });
};
export const rememberOpened = ({ url }) => {
  if (!opened.get().includes(url)) opened.set([url, ...opened.get()].slice(0, 300));
};
export const getOpened = opened.get;
export const useOpened = opened.use;

// Not shown before, and out since about then: an old story that only now made the page isn't news.
export const isNew = ({ url, published }, before) =>
  before !== null && !before.urls.includes(url) && new Date(published).getTime() > before.at - 24 * HOUR;

// New ones first, then the rest, then the ones they opened. Each keeps the order it came in.
export const freshFirst = (stories, before, openedBefore) => {
  const rank = (story) => (openedBefore.includes(story.url) ? 2 : isNew(story, before) ? 0 : 1);
  return stories.toSorted((a, b) => rank(a) - rank(b));
};
