import { callDatabase, readDatabase } from "./account";
import { getJson } from "./api";

// On this computer, made-up picks stand in until supabase/events.sql has been run.
const sample = async (city) => (import.meta.env.DEV ? (await import("./eventsSample")).samplePicks(city) : []);

// Either list can show without the other.
export const fetchEvents = async (city) => {
  const [picks, listed] = await Promise.allSettled([
    readDatabase("see_events", { near: city }),
    getJson(`/api/events?${new URLSearchParams({ near: city })}`),
  ]);
  return {
    picks: (picks.status === "fulfilled" ? picks.value : await sample(city)).map((event) => ({ ...event, isPick: true })),
    listed: listed.value?.events ?? [],
  };
};

// For the admin page.
export const fetchPicks = () => callDatabase("admin_events", {});
export const addPick = (event) => callDatabase("admin_add_event", { event });
export const removePick = (event) => callDatabase("admin_remove_event", { event });
