// Counts visits for the admin page (see supabase/admin.sql). It only ever says "one more": no cookies, no visitor
// ID, and nothing about who it was. The browser itself remembers whether it was counted today.
const ADDRESS = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_KEY;
const TODAY = "countedOn";
const OWNER = "isAdmin"; // Set once the admin page opens, so the owner's own visits stay out of it
const isLocal = (host) => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host);
const isBot = navigator.webdriver || /bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent);
// Testing on this computer never adds to the real numbers.
const isOn = Boolean(ADDRESS && KEY) && !isBot && (!isLocal(location.hostname) || isLocal(new URL(ADDRESS).hostname));

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage is off
  }
};
export const isOwner = () => read(OWNER) === "yes";
export const setOwner = () => write(OWNER, "yes");

const MOST = 10; // In one go
const WAIT = 1500;
let waiting = [];
let timer;
const send = () => {
  clearTimeout(timer);
  timer = undefined;
  while (waiting.length > 0) {
    fetch(`${ADDRESS}/rest/v1/rpc/count_use`, {
      method: "POST",
      keepalive: true, // Still goes when the page closes
      headers: { apikey: KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ events: waiting.splice(0, MOST) }),
    }).catch(() => {}); // A missed count doesn't matter
  }
};
if (isOn) document.addEventListener("visibilitychange", () => document.hidden && send());

const count = (kind, item, label) => {
  if (!isOn || isOwner()) return;
  waiting.push({ kind, item, label });
  timer ??= setTimeout(send, WAIT);
};

// Someone counts once a day, with the site they came from and what they're on.
let hasVisited = false;
const countVisit = () => {
  if (hasVisited) return;
  hasVisited = true;
  const today = new Date().toLocaleDateString("en-CA");
  const last = read(TODAY);
  if (last === today) return;
  write(TODAY, today);
  count("visit", "all");
  if (!last) count("visit", "new");
  count("device", matchMedia("(max-width: 760px)").matches ? "phone" : "computer");
  let from = "direct";
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, "");
    if (host !== location.hostname.replace(/^www\./, "")) from = host;
  } catch {
    // Typed in, or from an app that doesn't say
  }
  count("source", from);
};

const PAGES = { "/": "discover", "/culture": "culture", "/you": "you", "/vs": "versus", "/search": "search", "/album": "album", "/artistinfo": "artist", "/playlists": "playlists", "/match": "match", "/game": "game", "/friend": "friend", "/privacy": "privacy" };
export const countPage = (path) => {
  if (!Object.hasOwn(PAGES, path)) return;
  countVisit();
  count("page", PAGES[path]);
};

// What Culture gets used for: each look at the page, and whether a story, video or podcast was opened in it.
export const countCulture = (item) => count("open", item);

// Each part of Discover and Culture counts once until the site is reloaded: when it's seen, and when something in it is used.
const sections = new Set();
export const countSection = (kind, name) => {
  const key = `${kind} ${name}`;
  if (sections.has(key)) return;
  sections.add(key);
  count(kind, name);
};

// An album or artist counts once until the site is reloaded, however often it's reopened.
const opened = new Set();
export const countOpen = (kind, id, label) => {
  if (opened.has(id)) return;
  opened.add(id);
  count(kind, id, label);
};
export const countPlay = ({ id, name, artist }) => count("play", String(id), [name, artist].filter(Boolean).join(" · "));
