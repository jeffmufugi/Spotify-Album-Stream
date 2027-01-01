// Saves public/numberones.json: every album that was No. 1 in the US, by year, from Wikipedia's lists of Billboard's chart. Album
// pages show it. The daily update brings the latest two years up to date. `node scripts/number-ones.mjs 2000 2026` adds years.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { countWeeks, readWeeks } from "./numberOnes.js";
import { steadyFetch } from "./steady.js";
import { artistNames, readArtists } from "./years.js";

const OUT = new URL("../public/numberones.json", import.meta.url);
const FEWEST = 50; // Weeks in a whole year

const ask = async (url) => {
  const response = await steadyFetch(url, { headers: { "User-Agent": "music-stats-site/1.0" } });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
};
// The markup of up to 50 Wikipedia pages at once, as it only answers so many questions. A page that isn't there is "".
const getPages = async (titles) => {
  const query = new URLSearchParams({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", format: "json", formatversion: "2", titles: titles.join("|") });
  const answer = await (await ask(`https://en.wikipedia.org/w/api.php?${query}`)).json();
  if (answer.continue) throw new Error("Wikipedia left some pages out");
  const { pages, redirects = [] } = answer.query;
  return titles.map((title) => {
    const at = redirects.find(({ from }) => from === title)?.to ?? title;
    return pages.find((page) => page.title === at)?.revisions?.[0].slots.main.content ?? "";
  });
};
const albumsPage = (year) => `List of Billboard 200 number-one albums of ${year}`;

// Finds an artist's Spotify ID by name.
const getArtists = async () => {
  const ids = readArtists(await (await ask("https://kworb.net/spotify/artists.html")).text());
  return (artist) => artistNames(artist).map((name) => ids.get(name)).find(Boolean);
};

// `lists` is { [year]: its weeks }. Each album is [artist ID, name, first week, units that week, weeks at No. 1].
const saveNumberOnes = async (lists, idOf) => {
  const saved = JSON.parse(await readFile(OUT, "utf8").catch(() => "{}"));
  for (const [year, weeks] of Object.entries(lists)) {
    const albums = countWeeks(weeks).flatMap(({ name, artist, date, units, weeks }) => (idOf(artist) ? [[idOf(artist), name, date, units, weeks]] : []));
    if (albums.length > 0) saved[year] = albums;
  }
  await writeFile(OUT, `{\n${Object.entries(saved).map(([year, albums]) => `"${year}":${JSON.stringify(albums)}`).join(",\n")}\n}\n`);
};

const read = async (years) => {
  const pages = await getPages(years.map(albumsPage));
  return Object.fromEntries(years.map((year, index) => [year, readWeeks(pages[index], year)]));
};

// This year so far, and last year, which may still have gained weeks.
export const updateNumberOnes = async (today = new Date()) => {
  const now = today.getUTCFullYear();
  await saveNumberOnes(await read([now, now - 1]), await getArtists());
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [from, to] = process.argv.slice(2).map(Number);
  const years = Array.from({ length: to - from + 1 }, (_, index) => from + index);
  const lists = await read(years);
  for (const year of years) if (lists[year].length < FEWEST) console.warn(`${year} has only ${lists[year].length} weeks`);
  await saveNumberOnes(lists, await getArtists());
}
