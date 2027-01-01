import { readDatabase } from "./account";
import { pickFive } from "./fiveVideos";

// What this browser called "worth it" or "skip it" (see WorthWatch.jsx). The database only keeps how many said
// each (see supabase/votes.sql), and answers with that. Until it has been run, calls stay here.
const KEY = "videoCalls";
const MOST_KEPT = 200;
const today = () => new Date().toLocaleDateString("en-CA");

const read = () => {
  try {
    const { day, videos, calls, called } = JSON.parse(localStorage.getItem(KEY)) ?? {};
    return { day, videos: Array.isArray(videos) ? videos : [], calls: calls ?? {}, called: Array.isArray(called) ? called : [] };
  } catch {
    return { videos: [], calls: {}, called: [] };
  }
};
const write = (kept) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Storage is off, so it starts over next time
  }
};

// Today's videos and calls. They hold still all day, whatever comes out.
export const readToday = () => {
  const { day, videos, calls } = read();
  return day === today() && videos.length > 0 ? { videos, calls } : null;
};
export const pickToday = (videos) => pickFive(videos, read().called);
export const startToday = (videos) => {
  write({ day: today(), videos, calls: {}, called: read().called });
  return { videos, calls: {} };
};

// Resolves to how everyone called it, or null.
export const callVideo = async (id, isWorth) => {
  const kept = read();
  write({ ...kept, calls: { ...kept.calls, [id]: isWorth }, called: [id, ...kept.called].slice(0, MOST_KEPT) });
  if (import.meta.env.DEV) return null; // Testing never adds to the real votes
  return readDatabase("call_video", { which: id, is_worth: isWorth }).catch(() => null);
};
export const fetchCalls = (ids) => readDatabase("see_calls", { which: ids }).catch(() => ({}));
