import { getCache } from "@vercel/functions";
import { simple } from "../src/words.js";

// Finds artists' Spotify IDs with Wikidata, which knows many artists' IDs on each service. No key needed.
const KEEP = 60 * 24 * 60 * 60; // Seconds
const FEWEST_PAGES = 3; // Wikipedia pages an artist needs to be found by name alone

const ask = async (query) => {
  const response = await fetch("https://query.wikidata.org/sparql", {
    method: "POST",
    headers: { "User-Agent": "music-stats-site/1.0", Accept: "application/sparql-results+json" },
    body: new URLSearchParams({ query }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Wikidata answered ${response.status}`);
  return (await response.json()).results.bindings.map((row) =>
    Object.fromEntries(Object.entries(row).map(([key, { value }]) => [key, value]))
  );
};
const quote = (text) => JSON.stringify(text);
const LANGUAGES = ["en", "mul"];

// By their ID on another service: { [id]: { id, name } }.
export const findByKey = async (property, keys) => {
  if (keys.length === 0) return {};
  const rows = await ask(`SELECT ?key ?id ?name WHERE {
    VALUES ?key { ${keys.map(quote).join(" ")} }
    ?artist wdt:${property} ?key; wdt:P1902 ?id; rdfs:label ?name.
    FILTER(LANG(?name) IN ("en", "mul")) }`);
  return Object.fromEntries(rows.map(({ key, id, name }) => [key, { id, name }]));
};

// The other way around: an artist's IDs at Apple, by the one at Spotify.
export const findApple = async (id) => (await ask(`SELECT ?key WHERE { ?artist wdt:P1902 ${quote(id)}; wdt:P2850 ?key. }`)).map(({ key }) => key);

// "KATSEYE" is listed as "Katseye", and "NCT DREAM" as "NCT Dream".
const withoutCaps = (name) => name.replace(/\p{Lu}{4,}/gu, (word) => word[0] + word.slice(1).toLowerCase());

// By name, leaving out names that more than one artist has: { [name]: { id, pages } }. The number of
// Wikipedia pages about them says how widely known they are.
export const findKnown = async (names) => {
  if (names.length === 0) return {};
  const spellings = [...new Set(names.flatMap((name) => [name, withoutCaps(name)]))];
  const labels = spellings.flatMap((name) => LANGUAGES.map((language) => `${quote(name)}@${language}`));
  const rows = await ask(`SELECT DISTINCT ?artist ?name ?id ?pages WHERE {
    VALUES ?name { ${labels.join(" ")} }
    ?artist rdfs:label ?name; wdt:P1902 ?id; wikibase:sitelinks ?pages. }`);
  return Object.fromEntries(
    names.flatMap((name) => {
      const found = rows.filter((row) => row.name === name || row.name === withoutCaps(name));
      const isOnly = new Set(found.map(({ artist }) => artist)).size === 1;
      const fewest = found.some((row) => row.name === name) ? FEWEST_PAGES : FEWEST_PAGES * 3; // Less certain
      return isOnly && Number(found[0].pages) >= fewest ? [[name, { id: found[0].id, pages: Number(found[0].pages) }]] : [];
    })
  );
};

// The same with only the IDs: { [name]: id }.
export const findByName = async (names) =>
  Object.fromEntries(Object.entries(await findKnown(names)).map(([name, { id }]) => [name, id]));

const SEPARATOR = /(,\s+|\s+&\s+|\s+x\s+|\s+(?:feat|ft)\.?\s+)/i;

// Splits a credit such as "Drake & Don Toliver" into its artists. A known name stays whole ("Tyler, The Creator").
const split = (credit, known) => {
  if (known && simple(credit).startsWith(simple(known))) {
    const lead = credit.slice(0, known.length);
    const rest = credit.slice(known.length);
    if (!rest) return [lead];
    if (rest.split(SEPARATOR)[0] === "") return [lead, ...split(rest.replace(SEPARATOR, ""))];
  }
  return credit.split(SEPARATOR).filter((_, index) => index % 2 === 0);
};

// Adds `artists`, a list of { name, id }, to each item. An `id` is left out when it isn't certain.
// Items have `artist`, the credit, and may have the main artist's `appleArtist` or uploader's `channel` ID.
// `store` names where the found IDs are kept for when Wikidata is down.
export const addArtists = async (items, store) => {
  const unique = (list) => [...new Set(list.filter(Boolean))];
  try {
    const [apple, youtube] = await Promise.all([
      findByKey("P2850", unique(items.map(({ appleArtist }) => appleArtist))),
      findByKey("P2397", unique(items.map(({ channelId }) => channelId))),
    ]);
    const credits = items.map((item) => {
      const owner = apple[item.appleArtist] ?? youtube[item.channelId];
      const names = split(item.artist, owner?.name);
      return names.map((name, index) => {
        // Apple's ID is always the first artist's. A YouTube channel can belong to any of them, or a label.
        const isOwner = owner && (simple(name) === simple(owner.name) || (index === 0 && Boolean(apple[item.appleArtist])));
        return { name, id: isOwner ? owner.id : undefined };
      });
    });
    const ids = await findByName(unique(credits.flat().map(({ name, id }) => !id && name)));
    const result = credits.map((artists) => artists.map(({ name, id }) => ({ name, id: id ?? ids[name] })));
    await getCache().set(store, Object.fromEntries(result.flat().filter(({ id }) => id).map(({ name, id }) => [name, id])), { ttl: KEEP }).catch(() => {});
    return items.map((item, index) => ({ ...item, artists: result[index] }));
  } catch (error) {
    console.error(`artists: ${error.message}`);
    const saved = (await getCache().get(store).catch(() => null)) ?? {};
    return items.map((item) => ({ ...item, artists: split(item.artist).map((name) => ({ name, id: saved[name] })) }));
  }
};
