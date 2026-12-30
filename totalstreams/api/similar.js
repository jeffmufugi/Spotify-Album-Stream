import { getCache } from "@vercel/functions";

// Vercel function behind /api/similar: artists that people who play an artist also play, the closest first.
// ListenBrainz's open data says who they are, Wikidata matches its IDs to Spotify's, and Spotify's embeds
// have their photos. None of them needs a key. The most followed artists are in src/similar.json instead.
const DAY = 24 * 60 * 60; // Seconds
const MOST = 14;
const HEADERS = { "User-Agent": "music-stats-site/1.0" };
const ALGORITHM = "session_based_days_7500_session_300_contribution_5_threshold_10_limit_100_filter_True_skip_30";
const isId = (id) => typeof id === "string" && /^[A-Za-z0-9]{22}$/.test(id);
const isKey = (key) => /^[0-9a-f-]{36}$/.test(key);

const ask = async (url, options) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(7000), ...options, headers: { ...HEADERS, ...options?.headers } });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return response.json();
};
const askWikidata = async (values, name) => {
  const query = `SELECT ?id ?key WHERE { VALUES ?${name} { ${values.map((value) => `"${value}"`).join(" ")} } ?artist wdt:P1902 ?id; wdt:P434 ?key }`;
  const { results } = await ask("https://query.wikidata.org/sparql", {
    method: "POST",
    headers: { Accept: "application/sparql-results+json" },
    body: new URLSearchParams({ query }),
  });
  return results.bindings.map(({ id, key }) => ({ id: id.value, key: key.value }));
};

const findPhoto = async (id) => {
  const { thumbnail_url: url } = await ask(`https://open.spotify.com/oembed?url=https://open.spotify.com/artist/${id}`);
  const code = url?.match(/ab6761610000[0-9a-f]{4}([0-9a-f]+)$/)?.[1];
  return code ? `https://i.scdn.co/image/ab6761610000e5eb${code}` : null;
};

const findSimilar = async (id) => {
  const key = (await askWikidata([id], "id")).map((row) => row.key).find(isKey);
  if (!key) return [];
  const found = (await ask(`https://labs.api.listenbrainz.org/similar-artists/json?${new URLSearchParams({ artist_mbids: key, algorithm: ALGORITHM })}`)).filter(
    ({ artist_mbid: other }) => isKey(other) && other !== key
  );
  if (found.length === 0) return [];
  const keys = found.map(({ artist_mbid: other }) => other);
  const [ids, listeners] = await Promise.all([
    askWikidata(keys, "key"),
    ask("https://api.listenbrainz.org/1/popularity/artist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ artist_mbids: keys }),
    }).catch(() => []),
  ]);
  const idOf = new Map(ids.map((row) => [row.key, row.id]));
  const fansOf = new Map(listeners.map((row) => [row.artist_mbid, row.total_user_count]));
  // Everyone also plays the biggest stars, so being huge counts against them a little.
  const closest = found
    .map(({ artist_mbid: other, name, score }) => ({ id: idOf.get(other), name, score: score / (fansOf.get(other) || 10000) ** 0.35 }))
    .filter((artist) => isId(artist.id) && artist.id !== id)
    .sort((a, b) => b.score - a.score)
    .slice(0, MOST);
  const photos = await Promise.all(closest.map((artist) => findPhoto(artist.id).catch(() => null)));
  return closest.map(({ id, name }, index) => ({ id, name, image: photos[index] })).filter(({ image }) => image);
};

export default async function handler(req, res) {
  const { id, ...others } = req.query;
  if (!isId(id) || Object.keys(others).length > 0) return res.status(400).json({ error: "Expected an artist id" });
  const store = `similar-${id}`;
  try {
    let artists = await getCache().get(store).catch(() => null);
    if (!artists) {
      artists = await findSimilar(id);
      await getCache().set(store, artists, { ttl: 60 * DAY }).catch((error) => console.error(`similar: ${error.message}`));
    }
    res.setHeader("Cache-Control", `public, max-age=${DAY}, s-maxage=${30 * DAY}, stale-while-revalidate=${30 * DAY}`);
    return res.status(200).json({ artists });
  } catch (error) {
    console.error(`similar: ${error.message}`);
    return res.status(502).json({ error: "Failed to fetch similar artists" });
  }
}
