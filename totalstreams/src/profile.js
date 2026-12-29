import browserStore from "./browserStore";

// What the visitor calls themselves. Only friends they send their link to see it.
const store = browserStore("profile", { name: "" }, (saved) => typeof saved?.name === "string");
export const useProfile = store.use;
export const setName = (name) => store.set({ ...store.get(), name });
