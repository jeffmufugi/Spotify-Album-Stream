import { getCache } from "@vercel/functions";
import { findPhoto, readFeed } from "./_feeds.js";
import { findAnyArtist as findArtists, getPlays, interestIn } from "./_interest.js";
import { withMedia } from "./_media.js";
import { getEpisodes, withEpisode } from "./_podcasts.js";
import {
  ALWAYS_SITES,
  BLOCKED_WORDS,
  GENRES,
  MUSIC_WORDS,
  PER_ARTIST,
  PORTRAIT_SITES,
  RANKING,
  SERIOUS_WORDS,
  SITES,
  SPOTIFY,
} from "../src/newsTopics.js";
import similar from "../src/similar.json" with { type: "json" };
import { matcher, simple } from "../src/words.js";

// Vercel function behind /api/news: recent music stories, from the publications' own feeds and from Currents.
// What counts, and from where, is set in src/newsTopics.js.
// Set CURRENTS_API_KEY in Vercel's environment variables (or .env.local for `npm run dev`).
const quoted = (words) => words.map((word) => `"${word}"`).join(" OR ");
const MUSIC = `(${quoted(GENRES)})`;

const askCurrents = async (domain, key) => {
  const search = new URLSearchParams({ domain, query: MUSIC, language: "en", page_size: "20" }); // 20 is the free plan's most
  const response = await fetch(`https://api.currentsapi.services/v2/search?${search}`, {
    headers: { Authorization: `Bearer ${key}`, "User-Agent": "stream-count/1.0" },
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error(`Currents answered ${response.status}`);
  return (await response.json()).news ?? [];
};

const fetchSite = async (domain, key) => {
  const { feeds } = SITES[domain];
  if (!feeds) return askCurrents(domain, key);
  const pages = await Promise.allSettled(feeds.map((feed) => readFeed(feed, domain)));
  if (pages.every(({ status }) => status === "rejected")) throw pages[0].reason;
  return pages.flatMap(({ value }) => value ?? []);
};

// Remembers each site's stories, as feeds only list the newest, and for when a site fails or the
// day's Currents requests run out.
const DAY = 24 * 60 * 60 * 1000;
const MAX_DAYS = 9;
const MOST_KEPT = 60;
const remember = (site, stories) =>
  getCache().set(`news-${site}`, stories, { ttl: (MAX_DAYS * DAY) / 1000 }).catch((error) => console.error(`news: ${error.message}`));
const recall = (site) => getCache().get(`news-${site}`).catch(() => null);

const getSite = async (site, key) => {
  const before = (await recall(site)) ?? [];
  try {
    const found = await fetchSite(site, key);
    const urls = new Set(found.map(({ url }) => url));
    const stories = [...found, ...before.filter(({ url }) => !urls.has(url))].slice(0, MOST_KEPT);
    if (stories.length > 0) await remember(site, stories);
    return stories;
  } catch (error) {
    console.error(`news, ${site}: ${error.message}`);
    if (before.length === 0) throw error;
    return before;
  }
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

const findSerious = matcher(SERIOUS_WORDS);

// A clean picture of the first artist a headline names, for sites whose own can't be used.
const portraits = new Map(Object.values(similar.artists).map(([name, image]) => [simple(name), `https://i.scdn.co/image/${image}`]));
const findPortrait = (title) => {
  const [first] = findArtists(title)
    .filter((artist) => portraits.has(artist))
    .sort((a, b) => simple(title).indexOf(a) - simple(title).indexOf(b));
  return first ? portraits.get(first) : null;
};

// Some descriptions are the start of the article with its labels run together ("SummaryRich The…").
const cleanDescription = (text) => (/^Summary\S/.test(text) ? "" : text);

const toStory = ({ id, title, description, excerpt, url, image, published }) => {
  const link = webUrl(url);
  // "2026-03-24 12:05:00 +0000" isn't a date every browser understands.
  const date = new Date(String(published).replace(/^(\S+) (\S+) ([+-]\d\d):?(\d\d)$/, "$1T$2$3:$4"));
  if (!title || !link || Number.isNaN(date.getTime())) return null;
  const source = link.hostname.replace(/^www\./, "");
  if (!SITES[source]) return null;
  const isSerious = findSerious(title).length > 0;
  const usesPortrait = NO_PICTURES.includes(source) || PORTRAIT_SITES.includes(source);
  const picture = isSerious ? null : webUrl(usesPortrait ? findPortrait(title) : image);
  return {
    id,
    title: withoutSiteName(title, source),
    description: cleanDescription(withoutSiteName(description ?? "", source)),
    excerpt: excerpt ?? [],
    url: link.href,
    source,
    site: SITES[source].name,
    isSerious,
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

const findGenres = matcher([...GENRES, "rap", "band"]);
const findMusic = matcher(MUSIC_WORDS);
const findBlocked = matcher(BLOCKED_WORDS);

// Puts the biggest stories first and drops the ones that aren't about music.
const byRelevance = (stories, plays) => {
  const named = stories.map(({ title }) => findArtists(title));
  const mentions = {};
  named.flat().forEach((artist) => (mentions[artist] = (mentions[artist] ?? 0) + 1));

  return stories
    .map((story, index) => {
      const artists = named[index];
      const genres = findGenres(`${story.title} ${story.description}`).length > 0;
      const music = findMusic(story.title).length > 0;
      const inTitle = findGenres(story.title).length > 0;
      const onTopic =
        artists.length > 0 || (SITES[story.source].isMusic && music) || inTitle || (genres && music);
      // Without a listed artist, the description has to be on topic too.
      const checked = artists.length > 0 ? story.title : `${story.title} ${story.description}`;
      if (!onTopic || findBlocked(checked).length > 0) return null;

      // An artist in several headlines is big news today.
      const coverage = Math.min(3, Math.max(0, ...artists.map((artist) => mentions[artist] - 1)));
      const interest = interestIn(story.title, plays);
      // A story that only names someone famous is often gossip.
      const relevance = interest * (music ? 0.75 : 0.4) + (music ? 0.1 : 0) + coverage * 0.05;
      const score = relevance * RANKING.artist + (1 - daysOld(story) / MAX_DAYS) * RANKING.fresh;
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
      // Longer words and ones like "AK47", without endings, so "pardons" matches "pardoned".
      const words = (simple(story.title).match(/[a-z0-9]+/g) ?? [])
        .filter((word) => (word.length > 4 || /[a-z]\d/.test(word)) && !names.includes(word) && findMusic(word).length === 0)
        .map((word) => word.replace(/(ed|ing|s)$/, ""));
      // Two headlines about the same artist need less in common to be the same story.
      const isRepeat = events.some((event) => {
        const shared = words.filter((word) => event.words.has(word)).length;
        return shared >= (artists.some((artist) => event.artists.includes(artist)) ? 1 : 2);
      });
      if (isRepeat && (story.isSerious || !ALWAYS_SITES.includes(story.source))) return false;
      artists.forEach((artist) => (perArtist[artist] = (perArtist[artist] ?? 0) + 1));
      events.push({ artists, words: new Set(words) });
      return true;
    })
    .map(({ story }) => story);
};

const findSpotify = matcher(SPOTIFY.words);
const findSpotifyExtras = matcher(SPOTIFY.not);
const daysOld = ({ published }) => (Date.now() - new Date(published)) / DAY;

// Spotify's newest music stories. Its feed has no photos, so those come from the pages.
const pickSpotify = (stories) =>
  Promise.all(
    stories
      .filter((story) => daysOld(story) < SPOTIFY.days && findSpotify(story.title).length > 0 && findSpotifyExtras(story.title).length === 0)
      .sort((a, b) => daysOld(a) - daysOld(b))
      .slice(0, SPOTIFY.count)
      .map(async (story) => ({ ...story, image: webUrl(await findPhoto(story.url).catch(() => ""))?.href ?? null }))
  );

const MOST_HEADLINES = 10;
const PHOTO_SPOTS = 24; // Top stories: the page shows six at a time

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
    const [answers, plays] = await Promise.all([Promise.allSettled(Object.keys(SITES).map((site) => getSite(site, key))), getPlays()]);
    if (answers.every(({ status }) => status === "rejected")) throw answers[0].reason;
    const found = withoutRepeats(answers.flatMap(({ value }) => value ?? []).map(toStory).filter(Boolean));
    const isSpotify = ({ source }) => source === "newsroom.spotify.com";
    const spotify = await pickSpotify(found.filter(isSpotify));
    const recent = found.filter((story) => !isSpotify(story) && daysOld(story) < MAX_DAYS);
    const stories = withoutPileUps(byRelevance(recent, plays));

    // Photos first, the biggest story at the top. Spotify's own only fill in when there are too few.
    const withPhoto = stories.filter(({ image }) => image);
    const spotifyPhotos = spotify.filter(({ image }) => image);
    // `about` lets the page keep two stories about one artist apart.
    const photos = [...withPhoto, ...spotifyPhotos].slice(0, PHOTO_SPOTS).map((story) => ({ ...story, about: findArtists(story.title) }));
    const pictured = new Set(photos.map(({ url }) => url));
    // The best of the rest are headlines, which only show their photo in the pop-up.
    const headlines = [...stories, ...spotify]
      .filter(({ url }) => !pictured.has(url))
      .slice(0, MOST_HEADLINES)
      .map((story) => ({ ...story, image: null, photo: story.image }));

    const artistsOf = ({ title }) => findArtists(title);
    const [withPosts, episodes] = await Promise.all([withMedia([...photos, ...headlines], artistsOf), getEpisodes()]);
    const all = withPosts.map((story) => withEpisode(story, episodes, artistsOf(story)));

    // Visitors share one answer for two hours: 3 Currents requests each time, 36 a day.
    res.setHeader("Cache-Control", "public, max-age=600, s-maxage=7200, stale-while-revalidate=7200");
    return res.status(200).json({ stories: all });
  } catch (error) {
    console.error(`news: ${error.message}`);
    return res.status(502).json({ error: "Failed to fetch news" });
  }
}
