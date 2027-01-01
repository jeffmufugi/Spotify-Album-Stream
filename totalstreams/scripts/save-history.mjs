// Saves the total streams of every song on the albums we follow, once a day, as Spotify only shows today's.
// Run `npm run history`. It needs RAPIDAPI_KEY, and SUPABASE_SECRET_KEY to save: without that one it does nothing.
// `npm run history -- --dry` looks up three albums and saves nothing. The table is in supabase/history.sql.
import { readFile } from "node:fs/promises";
import { loadEnv } from "vite";
import { albumsOf, rowsOf, withoutRepeats } from "./history.js";

const HOST = "spotify23.p.rapidapi.com";
const AT_ONCE = 4; // The plan allows five a second
const PAUSE = 1100;
const TRIES = 3;
const SPARE = 200; // Lookups left for visitors
const CHUNK = 500; // Rows

const env = { ...loadEnv("production", process.cwd(), ["VITE_SUPABASE_", "RAPIDAPI_"]), ...process.env };
const isDry = process.argv.includes("--dry");
if (!env.SUPABASE_SECRET_KEY && !isDry) {
  console.warn("::warning::No history saved: SUPABASE_SECRET_KEY isn't set");
  process.exit();
}
if (!env.RAPIDAPI_KEY) throw new Error("RAPIDAPI_KEY isn't set");

const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));
let left = Infinity;

// Their server sometimes fails for a few minutes. Failed lookups aren't counted.
const lookUp = async (id, tries = TRIES) => {
  if (left <= SPARE) throw new Error(`only ${left} lookups left this month`);
  try {
    const response = await fetch(`https://${HOST}/album_tracks/?${new URLSearchParams({ id, offset: "0", limit: "300" })}`, {
      headers: { "x-rapidapi-key": env.RAPIDAPI_KEY, "x-rapidapi-host": HOST },
      signal: AbortSignal.timeout(15000),
    });
    const remaining = Number.parseInt(response.headers.get("x-ratelimit-requests-remaining"), 10);
    if (Number.isFinite(remaining)) left = Math.min(left, remaining);
    if (!response.ok) throw new Error(`RapidAPI answered ${response.status}`);
    return await response.json();
  } catch (error) {
    if (tries <= 1) throw error;
    await wait(4000);
    return lookUp(id, tries - 1);
  }
};

const save = async (rows) => {
  const response = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/song_days?on_conflict=song_id,day`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_SECRET_KEY, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`The database answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
};

const charts = JSON.parse(await readFile(new URL("../src/charts.json", import.meta.url), "utf8"));
const albums = albumsOf(charts).slice(0, isDry ? 3 : undefined);
const now = Date.now();
const found = [];
let missed = 0;
for (let i = 0; i < albums.length; i += AT_ONCE) {
  const batch = albums.slice(i, i + AT_ONCE).map(async (id) => {
    try {
      const rows = rowsOf(id, await lookUp(id), now);
      if (rows.length === 0) throw new Error("no stream counts");
      found.push(...rows);
    } catch (error) {
      missed += 1;
      console.warn(`${id}: ${error.message}`);
    }
  });
  await Promise.all([...batch, wait(PAUSE)]);
}

const rows = withoutRepeats(found);
if (isDry) console.log(rows.slice(0, 3));
else for (let i = 0; i < rows.length; i += CHUNK) await save(rows.slice(i, i + CHUNK));
console.log(`${isDry ? "Found" : "Saved"} ${rows.length} songs from ${albums.length - missed} of ${albums.length} albums for ${rows[0]?.day}. Lookups left: ${left}`);
if (missed > albums.length / 2) process.exitCode = 1; // So GitHub says something's wrong
