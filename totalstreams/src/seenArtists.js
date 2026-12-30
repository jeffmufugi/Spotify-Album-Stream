import browserStore from "./browserStore";

// When each suggested artist was last shown to the visitor: { [id]: when }. The ones they haven't seen in
// the longest come up first, so nobody is gone for good.
const KEEP = 60 * 24 * 60 * 60 * 1000;
const store = browserStore("seenArtists", {}, (saved) => typeof saved === "object" && saved !== null && !Array.isArray(saved));

export const lastSeen = (id) => store.get()[id] ?? 0;
export const markSeen = (ids) => {
  const now = Date.now();
  const recent = Object.entries(store.get()).filter(([, at]) => now - at < KEEP);
  store.set({ ...Object.fromEntries(recent), ...Object.fromEntries(ids.map((id) => [id, now])) });
};
export const clearSeen = () => store.set({});
