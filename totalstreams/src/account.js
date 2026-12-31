import { useSyncExternalStore } from "react";
import mergeLibrary, { EMPTY, tidy } from "./mergeLibrary";
import { setOwner } from "./count";
import { getPlaylists, onPlaylists, replacePlaylists } from "./playlistStore";
import { profile } from "./profile";
import { clearRecentAlbums } from "./recentAlbums";
import { recentPlays } from "./recentPlays";
import { clearSeen } from "./seenArtists";
import { savedShows } from "./savedShows";
import { followedArtists } from "./yourArtists";

// Accounts: an email that gets a code, a name, and what the visitor kept (see supabase/setup.sql). The
// browser still keeps its own copy, so the site works the same without an account or a connection.
// Both values are public by design: the database only lets people reach their own row.
const ADDRESS = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_KEY;
export const CODE_LENGTH = 6;
export const isConnected = Boolean(ADDRESS && KEY);
export const hasAccounts = isConnected || import.meta.env.DEV; // Hidden on the live site until it's set up

const SESSION = "account"; // Where the sign-in is kept
const SYNCED = "accountSynced"; // { user, rev, mark }: the last save this browser saw
const WAIT = 1200; // After a change, for the next one
const REST = 30 * 1000; // Between checks for changes from other devices

// Who is signed in: { id, email }, or null.
let user = null;
const listeners = new Set();
const setUser = (next) => {
  user = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useAccount = () => useSyncExternalStore(subscribe, () => user);

// Whether to show the way to the admin page: only to the account the database said is an admin, not to others
// who sign in on the same browser. The database decides who gets in. While a sign-in is still being picked up,
// it goes by whose it is, so the menu doesn't jump.
const ADMIN = "adminAccount";
const isAdminNow = () => {
  try {
    const admin = localStorage.getItem(ADMIN);
    return admin !== null && admin === (user?.id ?? JSON.parse(localStorage.getItem(SESSION))?.user?.id);
  } catch {
    return false;
  }
};
export const useIsAdmin = () => useSyncExternalStore(subscribe, isAdminNow);

// Only people with an account download the code for it.
let client;
const connect = () =>
  (client ??= import("@supabase/supabase-js")
    .then(({ createClient }) => {
      const made = createClient(ADDRESS, KEY, { auth: { storageKey: SESSION, detectSessionInUrl: false } });
      made.auth.onAuthStateChange((event) => event === "SIGNED_OUT" && setUser(null)); // In another tab, or it ran out
      return made;
    })
    .catch((error) => {
      client = undefined; // So the next try starts over
      throw error;
    }));
const check = ({ data, error }) => {
  if (error) throw error;
  return data;
};

// Runs one of the database's own functions (see supabase/friends.sql).
export const callDatabase = async (name, values) => {
  if (!isConnected) throw new Error("Not connected");
  await queue; // The row it needs may still be on its way
  return check(await (await connect()).rpc(name, values));
};

// The same, for what anyone may read. Visitors without an account don't download the code for accounts.
export const readDatabase = async (name, values) => {
  if (user || localStorage.getItem(SESSION)) return callDatabase(name, values);
  if (!isConnected) throw new Error("Not connected");
  const response = await fetch(`${ADDRESS}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify(values),
  });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
};

// Proof of who is signed in, for the site's own server.
export const getToken = async () => (await (await connect()).auth.getSession()).data.session?.access_token;

const readLibrary = () => ({ ...getPlaylists(), artists: followedArtists.get(), shows: savedShows.get() });
const writeLibrary = ({ playlists, currentId, artists, shows }) => {
  replacePlaylists({ playlists, currentId });
  followedArtists.set(artists);
  savedShows.set(shows);
};
const readSynced = () => {
  try {
    return JSON.parse(localStorage.getItem(SYNCED));
  } catch {
    return null;
  }
};
// A short stand-in for everything kept, to tell whether it changed.
const markOf = (name, library) => {
  const text = JSON.stringify([name, tidy(library)]);
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 33 + text.charCodeAt(i)) | 0;
  return `${text.length}.${hash}`;
};
const mark = () => markOf(profile.get().name.trim(), readLibrary());
const setSynced = (rev) => localStorage.setItem(SYNCED, JSON.stringify({ user: user.id, rev, mark: mark() }));
const isChanged = () => readSynced()?.mark !== mark();

let lastCheck = 0;
const sync = async () => {
  if (!user) return;
  const database = (await connect()).from("profiles");
  for (let tries = 0; tries < 3; tries += 1) {
    const [saved] = check(await database.select("name, data, rev").eq("id", user.id));
    const synced = readSynced();
    const isMine = synced?.user === user.id;
    if (!saved) {
      if (synced && !isMine) {
        writeLibrary(EMPTY); // The last person's, whose sign-in ran out
        profile.set({ name: "" });
        recentPlays.set([]);
        clearRecentAlbums();
        clearSeen();
      }
      check(await database.insert({ id: user.id, name: profile.get().name.trim(), data: readLibrary() }));
      setSynced(1);
      break;
    }
    if (!isMine || saved.rev !== synced.rev) {
      const theirs = tidy(saved.data);
      // Someone else's leftovers stay out of it. Changes from before signing in, or made offline, go in.
      const keepsMine = isMine ? isChanged() : !synced;
      writeLibrary(keepsMine ? mergeLibrary(tidy(readLibrary()), theirs) : theirs);
      if (!isMine || !keepsMine) profile.set({ name: saved.name || (synced && !isMine ? "" : profile.get().name) });
      localStorage.setItem(SYNCED, JSON.stringify({ user: user.id, rev: saved.rev, mark: markOf(saved.name, theirs) }));
    }
    if (!isChanged()) break;
    // Only over the save it started from. If another device got in first, it goes again.
    const sent = { name: profile.get().name.trim(), data: readLibrary() };
    const done = check(
      await database.update({ ...sent, rev: saved.rev + 1, updated_at: new Date().toISOString() }).eq("id", user.id).eq("rev", saved.rev).select("rev")
    );
    if (done.length === 0) continue;
    localStorage.setItem(SYNCED, JSON.stringify({ user: user.id, rev: saved.rev + 1, mark: markOf(sent.name, sent.data) }));
    if (!isChanged()) break; // Or something changed while it was saving
  }
  lastCheck = Date.now();
};

// One at a time.
let queue = Promise.resolve();
const syncSoon = () => {
  const turn = queue.then(sync);
  queue = turn.catch(() => {}); // It's still in the browser, and goes with the next change or visit
  return turn;
};
let timer;
const changed = () => {
  if (!user) return;
  clearTimeout(timer);
  timer = setTimeout(() => user && isChanged() && syncSoon().catch(() => {}), WAIT);
};
for (const watch of [onPlaylists, profile.subscribe, followedArtists.subscribe, savedShows.subscribe]) watch(changed);
document.addEventListener("visibilitychange", () => {
  if (user && document.visibilityState === "visible" && Date.now() - lastCheck > REST) syncSoon().catch(() => {});
});

// Asks once per visit. From then on an admin's browser isn't counted either.
const ASKED = "adminCheck";
const checkAdmin = async (id) => {
  if (sessionStorage.getItem(ASKED) === id) return;
  const isAdmin = check(await (await connect()).rpc("is_admin"));
  sessionStorage.setItem(ASKED, id);
  if (isAdmin) {
    setOwner();
    localStorage.setItem(ADMIN, id);
  } else if (localStorage.getItem(ADMIN) === id) {
    localStorage.removeItem(ADMIN);
  }
  if (user?.id === id) setUser({ ...user });
};

const enter = (found) => {
  setUser({ id: found.id, email: found.email });
  checkAdmin(found.id).catch(() => {}); // The admin page's own address still works
};

// Picks up where they left off, on every page.
export const resume = async () => {
  if (!isConnected || !localStorage.getItem(SESSION)) return;
  const { auth } = await connect();
  const { data } = await auth.getSession();
  if (!data.session) return;
  enter(data.session.user);
  await syncSoon();
};

// `captchaToken` is proof that it's a person, when that's on (see captcha.js).
export const sendCode = async (email, captchaToken) => {
  if (!isConnected) throw new Error("Not connected");
  check(await (await connect()).auth.signInWithOtp({ email, options: { captchaToken } }));
};

// Returns whether they still need a name.
export const enterCode = async (email, code) => {
  const { auth } = await connect();
  enter(check(await auth.verifyOtp({ email, token: code, type: "email" })).user);
  await syncSoon().catch(() => {}); // They're in, and it saves with the next change
  return !profile.get().name.trim();
};

const leave = async () => {
  clearTimeout(timer);
  setUser(null);
  localStorage.removeItem(SYNCED);
  await (await connect()).auth.signOut({ scope: "local" }).catch(() => {});
};

// Takes their things off this device, once they're safely in the account.
export const signOut = async () => {
  await syncSoon();
  if (isChanged()) throw new Error("Not saved");
  await leave();
  writeLibrary(EMPTY);
  profile.set({ name: "" });
  recentPlays.set([]);
  clearRecentAlbums();
  clearSeen();
};

// What they kept stays in this browser.
export const deleteAccount = async () => {
  check(await (await connect()).rpc("delete_account"));
  await leave();
};
