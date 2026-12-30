import browserStore from "./browserStore";

// Suggested artists the visitor waved away: { [id]: when }. They only rest for a while, then can come up again.
const REST = 7 * 24 * 60 * 60 * 1000;
const store = browserStore("restingArtists", {}, (saved) => typeof saved === "object" && saved !== null && !Array.isArray(saved));

const stillResting = (saved) => Object.fromEntries(Object.entries(saved).filter(([, at]) => Date.now() - at < REST));
export const restArtist = (id) => store.set({ ...stillResting(store.get()), [id]: Date.now() });
export const useResting = () => stillResting(store.use());
export const clearResting = () => store.set({});
