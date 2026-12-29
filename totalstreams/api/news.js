import { ARTISTS, BLOCKED_WORDS, GENRES, HIP_HOP_SITES, MUSIC_WORDS, PER_ARTIST, SITES } from "../src/newsTopics.js";

// Vercel function behind /api/news: recent hip hop stories from Currents.
// What counts as hip hop is set in src/newsTopics.js.
// Set CURRENTS_API_KEY in Vercel's environment variables (or .env.local for `npm run dev`).
const quoted = (words) => words.map((word) => `"${word}"`).join(" OR ");
const HIP_HOP = `(${quoted([...GENRES, ...ARTISTS])})`;

const fetchSite = async (domain, key) => {
  const search = new URLSearchParams({ domain, language: "en", page_size: "20" }); // 20 is the free plan's most
  if (!HIP_HOP_SITES.includes(domain)) search.set("query", HIP_HOP);
  const response = await fetch(`https://api.currentsapi.services/v2/search?${search}`, {
    headers: { Authorization: `Bearer ${key}`, "User-Agent": "stream-count/1.0" },
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error(`Currents answered ${response.status}`);
  return (await response.json()).news ?? [];
};

// These don't let other websites show their pictures.
const NO_PICTURES = ["rollingstone.com", "billboard.com", "variety.com", "hollywoodreporter.com", "deadline.com", "vibe.com", "latimes.com"];
const isLogo = (url) => /\/facebook[^/]*\.(jpe?g|png)$/i.test(url.pathname); // The site's logo, not a photo

// Only pass on real web addresses, as these come from other sites.
const webUrl = (address) => {
  try {
    const url = new URL(address);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
};

// Drops the site's own name from the end of a headline ("… - The Korea Times").
const withoutSiteName = (title, source) => {
  const plain = (text) => text.toLowerCase().replace(/^the /, "").replace(/[^a-z0-9]/g, "");
  const [, headline, ending] = title.match(/^(.+) [-|–—] ([^-|–—]+)$/) ?? [];
  return ending && plain(source).startsWith(plain(ending) || " ") ? headline : title;
};

const toStory = ({ id, title, description, url, image, published }) => {
  const link = webUrl(url);
  // "2026-03-24 12:05:00 +0000" isn't a date every browser understands.
  const date = new Date(String(published).replace(/^(\S+) (\S+) ([+-]\d\d):?(\d\d)$/, "$1T$2$3:$4"));
  if (!title || !link || Number.isNaN(date.getTime())) return null;
  const source = link.hostname.replace(/^www\./, "");
  if (!SITES.includes(source)) return null;
  const picture = NO_PICTURES.includes(source) ? null : webUrl(image);
  return {
    id,
    title: withoutSiteName(title, source),
    description: description ?? "",
    url: link.href,
    source,
    image: picture?.protocol === "https:" && !isLogo(picture) ? picture.href : null,
    published: date.toISOString(),
  };
};

// The same story often comes back more than once.
const withoutRepeats = (stories) => {
  const seen = new Set();
  return stories.filter(({ url, title }) => {
    const keys = [url, title.toLowerCase()];
    if (keys.some((key) => seen.has(key))) return false;
    keys.forEach((key) => seen.add(key));
    return true;
  });
};

// Whole words only, so "EP" doesn't match "keep". Accents and curly quotes don't matter.
const simple = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[‘’]/g, "'").toLowerCase();
const matcher = (words) => {
  const options = words.map((word) => simple(word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const pattern = new RegExp(`(?<![a-z0-9])(?:${options})(?![a-z0-9])`, "g");
  return (text) => [...new Set(simple(text).match(pattern) ?? [])];
};
const findArtists = matcher(ARTISTS);
const findGenres = matcher([...GENRES, "rap"]);
const findMusic = matcher(MUSIC_WORDS);
const findBlocked = matcher(BLOCKED_WORDS);

// Puts the biggest stories first and drops the ones that aren't about this music.
const byRelevance = (stories) => {
  const named = stories.map(({ title }) => findArtists(title));
  const mentions = {};
  named.flat().forEach((artist) => (mentions[artist] = (mentions[artist] ?? 0) + 1));

  return stories
    .map((story, index) => {
      const artists = named[index];
      const genres = findGenres(`${story.title} ${story.description}`).length > 0;
      const music = findMusic(story.title).length > 0;
      const inTitle = findGenres(story.title).length > 0;
      const onTopic = artists.length > 0 || inTitle || (genres && music) || HIP_HOP_SITES.includes(story.source);
      // Without a listed artist, the description has to be on topic too.
      const checked = artists.length > 0 ? story.title : `${story.title} ${story.description}`;
      if (!onTopic || findBlocked(checked).length > 0) return null;

      // An artist in several headlines is big news today.
      const coverage = Math.min(3, Math.max(0, ...artists.map((artist) => mentions[artist] - 1)));
      const days = (Date.now() - new Date(story.published)) / 86400000;
      const score =
        (artists.length > 0 ? 4 : 0) + (music ? 2 : 0) + (genres ? 1 : 0) + (story.image ? 1 : 0) + coverage - days * 2;
      return { story, artists, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
};

// Keeps the best few stories about each artist, and one of each event.
const withoutPileUps = (ranked) => {
  const perArtist = {};
  const events = [];
  return ranked
    .filter(({ story, artists }) => {
      if (artists.some((artist) => perArtist[artist] >= PER_ARTIST)) return false;
      const names = artists.join(" ");
      const words = (simple(story.title).match(/[a-z0-9]{5,}/g) ?? []).filter(
        (word) => !names.includes(word) && findMusic(word).length === 0
      );
      // Two headlines about the same artist need less in common to be the same story.
      const isRepeat = events.some((event) => {
        const shared = words.filter((word) => event.words.has(word)).length;
        return shared >= (artists.some((artist) => event.artists.includes(artist)) ? 1 : 2);
      });
      if (isRepeat) return false;
      artists.forEach((artist) => (perArtist[artist] = (perArtist[artist] ?? 0) + 1));
      events.push({ artists, words: new Set(words) });
      return true;
    })
    .map(({ story }) => story);
};

export default async function handler(req, res) {
  // Extra parameters would skip the saved answer and use up requests.
  if (Object.keys(req.query).length > 0) return res.status(400).json({ error: "No parameters expected" });

  const key = process.env.CURRENTS_API_KEY;
  if (!key) {
    console.error("CURRENTS_API_KEY is not set");
    return res.status(500).json({ error: "Server is not configured" });
  }

  try {
    // Some of the answers are enough to show something, so only fail when all of them do.
    const answers = await Promise.allSettled(SITES.map((site) => fetchSite(site, key)));
    if (answers.every(({ status }) => status === "rejected")) throw answers[0].reason;
    const found = answers.flatMap(({ value }) => value ?? []).map(toStory).filter(Boolean);
    const stories = withoutPileUps(byRelevance(withoutRepeats(found)));
    const lead = stories.findIndex(({ image }) => image); // The top story needs a photo
    if (lead > 0) stories.unshift(...stories.splice(lead, 1));

    // Visitors share one answer every three hours: a request per site each time, 64 a day.
    res.setHeader("Cache-Control", "public, max-age=600, s-maxage=10800, stale-while-revalidate=10800");
    return res.status(200).json({ stories });
  } catch (error) {
    console.error(`news: ${error.message}`);
    return res.status(502).json({ error: "Failed to fetch news" });
  }
}
