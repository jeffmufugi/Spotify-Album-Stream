import browserStore from "./browserStore";

// What the visitor calls themselves. Only friends they send their link to see it.
export const LONGEST_NAME = 24;
export const profile = browserStore("profile", { name: "" }, (saved) => typeof saved?.name === "string");
export const useProfile = profile.use;
export const setName = (name) => profile.set({ ...profile.get(), name: name.slice(0, LONGEST_NAME) });
