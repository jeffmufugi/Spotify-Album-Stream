// While a new version goes live, a page can ask for a file that's not there yet, or not there anymore. That left it
// blank. This asks for the file again, past the browser's saved answer, and then reloads the page.
const TRIES = 3; // Within a minute, so a file that's really gone can't reload it forever
const KEY = "reloads";

const recent = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "[]").filter((at) => Date.now() - at < 60_000);
  } catch {
    return [];
  }
};

let isReloading = false;

window.addEventListener("vite:preloadError", async ({ payload }) => {
  const before = recent();
  if (isReloading || !navigator.onLine || before.length >= TRIES) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...before, Date.now()]));
  } catch {
    return; // Without the count it might never stop
  }
  isReloading = true;
  await new Promise((done) => setTimeout(done, before.length * 2000)); // The new version may need a moment
  const file = payload?.message?.match(/\/assets\/[\w-]+\.(?:js|css)/)?.[0];
  if (file) await fetch(file, { cache: "reload" }).catch(() => {});
  window.location.reload();
});
