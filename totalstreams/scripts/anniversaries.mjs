// Makes public/anniversaries.json, the famous albums behind "On this day" on Culture, from Wikidata (free to use, no key).
// Run it now and then: node scripts/anniversaries.mjs. Albums whose Apple number Wikidata doesn't have are looked up on
// Apple, slowly, as it only answers about 20 times a minute. Stopping it is fine: it carries on from what it saved.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { simple } from "../src/words.js";

const FILE = new URL("../public/anniversaries.json", import.meta.url);
const FEWEST_PAGES = 10; // In how many languages Wikipedia writes about an album says how famous it is
const PER_DAY = 6;
const { artists } = JSON.parse(readFileSync(new URL("../src/similar.json", import.meta.url)));
const known = new Set(Object.values(artists).map(([name]) => simple(name)));

// Albums, studio albums, EPs and mixtapes with a release day, and their numbers on Spotify and Apple Music. One kind at a
// time, as Wikidata gives up on longer questions.
const ask = async (type) => {
  const query = `SELECT ?item ?name (SAMPLE(?by) AS ?artist) (MIN(?at) AS ?date) (SAMPLE(?s) AS ?spotify) (SAMPLE(?a) AS ?apple) (SAMPLE(?links) AS ?pages) WHERE {
    ?item wdt:P31 wd:${type}; wdt:P2205 ?s; wikibase:sitelinks ?links; p:P577/psv:P577 [wikibase:timeValue ?at; wikibase:timePrecision 11].
    FILTER(?links >= ${FEWEST_PAGES})
    ?item wdt:P175/rdfs:label ?by. FILTER(LANG(?by) = "en")
    ?item rdfs:label ?name. FILTER(LANG(?name) = "en")
    OPTIONAL { ?item wdt:P2281 ?a }
  } GROUP BY ?item ?name`;
  const response = await fetch("https://query.wikidata.org/sparql", {
    method: "POST",
    headers: { Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "music-stats-site/1.0" },
    body: new URLSearchParams({ query }),
  });
  if (!response.ok) throw new Error(`Wikidata answered ${response.status}`);
  return (await response.json()).results.bindings;
};
const answers = [];
for (const type of ["Q482994", "Q208569", "Q169930", "Q220935"]) answers.push(...(await ask(type)));
const albums = [...new Map(answers.map((album) => [album.item.value, album])).values()];

// What earlier runs found on Apple. Null means it isn't there.
const keyOf = ({ name, artist }) => `${name} · ${artist}`;
const before = existsSync(FILE) ? Object.values(JSON.parse(readFileSync(FILE))).flat() : [];
const found = new Map(before.map((album) => [keyOf(album), album.apple]));

const days = {};
for (const { name, artist, date, spotify, apple, pages } of albums) {
  const [year, month, day] = date.value.slice(0, 10).split("-");
  if (month === "01" && day === "01") continue; // Often means nobody knew the day
  const album = { year: Number(year), name: name.value, artist: artist.value };
  if (/^[A-Za-z0-9]{22}$/.test(spotify?.value ?? "")) album.id = spotify.value;
  album.apple = /^\d+$/.test(apple?.value ?? "") ? apple.value : found.get(keyOf(album));
  // People here know the artists the site has more often than not, so theirs go first.
  const fame = Number(pages.value) + (known.has(simple(artist.value)) ? 25 : 0);
  (days[`${month}-${day}`] ??= []).push({ album, fame });
}
const kept = Object.entries(days).sort().map(([day, list]) => [day, list.sort((a, b) => b.fame - a.fame).slice(0, PER_DAY).map(({ album, fame }) => ({ ...album, fame }))]);
const save = () => {
  const ready = kept.map(([day, albums]) => [day, albums.filter(({ apple }) => apple)]).filter(([, albums]) => albums.length > 0);
  writeFileSync(FILE, JSON.stringify(Object.fromEntries(ready)));
  console.log(`${ready.flatMap(([, albums]) => albums).length} albums on ${ready.length} days`);
};
save();

const plain = (text) => simple(text).replace(/\(.*?\)|\[.*?\]/g, "").replace(/[^\p{L}\p{N}]/gu, "");
const missing = kept.flatMap(([, albums]) => albums).filter(({ apple }) => !apple);
console.log(`${missing.length} to look up`);
for (const [index, album] of missing.entries()) {
  await wait(3200);
  const search = new URLSearchParams({ term: `${album.name} ${album.artist}`, entity: "album", limit: "10", country: "US" });
  const answer = await fetch(`https://itunes.apple.com/search?${search}`).then((response) => (response.ok ? response.json() : null)).catch(() => null);
  if (!answer) await wait(30000); // Asked too often
  const match = answer?.results.find(({ collectionName, artistName }) => plain(collectionName) === plain(album.name) && plain(artistName).includes(plain(album.artist)));
  if (match) album.apple = String(match.collectionId);
  if (index % 25 === 24) save();
}
save();
