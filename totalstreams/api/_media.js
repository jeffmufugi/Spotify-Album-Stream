import { getCache } from "@vercel/functions";
import { SITES } from "../src/newsTopics.js";
import { isRelease } from "../src/storyMatch.js";
import { simple } from "../src/words.js";

// Finds the real thing behind a story in its article, for api/news.js: the video, the post, or the page it's
// about, such as a casting call. None of it needs a key. Each article is only read once.
const DAY = 24 * 60 * 60; // Seconds
const KEPT = 9 * DAY;
const MOST_VIDEOS = 4; // More than this is a list, such as the year's best verses
const MOST_POSTS = 3;
const AGENT = { "User-Agent": "music-stats-site/1.0" };

// Other publications, shops for apps and the like aren't what a story is about.
const NOT_SOURCES = [
  ...Object.keys(SITES).filter((site) => site !== "newsroom.spotify.com"),
  "xxlmag.com", "hollywoodreporter.com", "deadline.com", "vibe.com", "latimes.com", "allhiphop.com", "hypebot.com", "hotnewhiphop.com", "tmz.com", "people.com", "ew.com",
  "usatoday.com", "washingtonpost.com", "cnn.com", "nbcnews.com", "abcnews.go.com", "cbsnews.com", "reuters.com", "stereogum.com", "thefader.com", "nme.com",
  "wikipedia.org", "genius.com", "ubpass.co", "aboutads.info", "dvidshub.net", "gettyimages.com", "townsquaremedia.com",
  "facebook.com", "instagram.com", "x.com", "twitter.com", "tiktok.com", "youtube.com", "youtu.be", "threads.net", "threads.com", "reddit.com",
  "spotify.com", "music.apple.com", "apps.apple.com", "amazon.com", "amzn.to",
];
const hostOf = (url) => new URL(url).hostname.replace(/^www\./, "");
const isSource = (url) => {
  try {
    const host = hostOf(url);
    return new URL(url).protocol === "https:" && !NOT_SOURCES.some((site) => host === site || host.endsWith(`.${site}`));
  } catch {
    return false;
  }
};

const decode = (text) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#0*(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&mdash;/g, "—").replace(/&ndash;/g, "–").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const plainText = (html) => decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

const YOUTUBE = /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=)|youtu\.be\/)([\w-]{11})(?![\w-])/;
const TWEET = /(?:twitter|x)\.com\/(\w{1,15})\/status\/(\d{5,25})/;
const INSTAGRAM = /instagram\.com\/(?:[\w.]+\/)?(p|reel)\/([\w-]{5,40})/;

const SMALL = new Set("a an and at for from get gets he her his in into is it its new of on or over s she that the their they this to up was with year years first more".split(" "));
const wordsOf = (text) => new Set((simple(text).match(/[a-z0-9]+/g) ?? []).filter((word) => word.length > 2 && !SMALL.has(word)).map((word) => word.replace(/s$/, "")));

// What to call a link, by what the article says around it.
const ACTIONS = [
  { words: /\b(casting|audition|apply|application|job listing)\b/i, label: "Apply" },
  { words: /\b(tickets?|presale|rsvp)\b/i, label: "Get tickets" },
  { words: /\b(pre-?order|merch|merchandise|store|shop)\b/i, label: "Shop", isExtra: true },
  { words: /\b(vote|voting)\b/i, label: "Vote" },
  { words: /\b(donate|gofundme|fundraiser)\b/i, label: "Donate" },
];

// Everything an article's own text and embeds lead to. Menus and "related" lists aren't in paragraphs.
export const readArticle = (html, title) => {
  const body = html.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/g, "");
  const embedded = [...body.matchAll(/<(?:iframe|blockquote)\b[^>]*>/g)].map(([tag]) => decode(tag));
  // The Guardian keeps its posts in the page's data, as text.
  const kept = [...body.matchAll(/data-instgrm-permalink=[^h]{0,12}(https:\/\/www\.instagram\.com\/[\w./-]+)/g)].map(([, url]) => url);
  const linked = (body.match(/<p[\s>][\s\S]*?<\/p>/g) ?? []).flatMap((paragraph) =>
    [...paragraph.matchAll(/<a\b[^>]*?\shref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(([, href, inside]) => ({ url: decode(href).trim(), text: plainText(inside) }))
  );
  const idsIn = (list, pattern, pick) => [...new Set(list.map((text) => text.match(pattern)).filter(Boolean).map(pick))];
  const urls = linked.map(({ url }) => url);
  const quotes = (body.match(/<blockquote\b[\s\S]*?<\/blockquote>/g) ?? []).map(decode);

  const headline = wordsOf(title);
  const pages = linked
    .filter(({ url, text }) => text && isSource(url))
    .map(({ url, text }) => {
      const action = ACTIONS.find(({ words }) => words.test(text));
      const shared = [...wordsOf(text)].filter((word) => headline.has(word)).length;
      return { url, label: action?.label ?? null, score: (action ? (action.isExtra ? 1 : 6) : 0) + shared * 1.5 };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);
  return {
    embeds: idsIn(embedded, YOUTUBE, ([, id]) => id),
    videos: idsIn(urls, YOUTUBE, ([, id]) => id),
    posts: [
      ...idsIn([...quotes, ...urls], TWEET, ([, user, id]) => `x ${user} ${id}`),
      ...idsIn([...embedded, ...kept, ...urls], INSTAGRAM, ([, kind, id]) => `instagram ${kind} ${id}`),
    ],
    page: pages[0] ? { url: pages[0].url, label: pages[0].label, site: hostOf(pages[0].url) } : null,
  };
};

const getJson = async (url) => {
  const response = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(4000) });
  if (response.status >= 400 && response.status < 500) return null; // Gone, or not for other sites
  if (!response.ok) throw new Error(`${hostOf(url)} answered ${response.status}`);
  return response.json();
};

// Only videos that may play on other sites.
const checkVideo = async (id) => {
  const url = `https://www.youtube.com/watch?v=${id}`;
  const found = await getJson(`https://www.youtube.com/oembed?${new URLSearchParams({ url, format: "json" })}`);
  return found && { id, url, title: found.title, channel: found.author_name };
};
const checkPost = async (post) => {
  const [site, first, id] = post.split(" ");
  if (site === "instagram") return { site: "Instagram", id, kind: first, url: `https://www.instagram.com/${first}/${id}/` };
  const url = `https://x.com/${first}/status/${id}`;
  const found = await getJson(`https://publish.twitter.com/oembed?${new URLSearchParams({ url, omit_script: "1", dnt: "true" })}`);
  if (!found) return null;
  const text = plainText((found.html.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "").replace(/<a\b[^>]*>(?:https?:\/\/t\.co|pic\.twitter)[\s\S]*?<\/a>/g, ""));
  const hasMedia = />\s*pic\.(?:twitter|x)\.com\//.test(found.html);
  return { site: "X", id, url, by: found.author_name, hasMedia, text: text.length > 200 ? `${text.slice(0, 200).replace(/\s+\S*$/, "")}…` : text };
};

const ABOUT_VIDEO = /\b(videos?|visuals?|interview|performs?|performance|trailer|freestyle|watch|episode|documentary)\b/i;

const findMedia = async ({ url, title }, artists) => {
  const response = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(7000) });
  if (!response.ok) throw new Error(`${hostOf(url)} answered ${response.status}`);
  const { embeds, videos, posts, page } = readArticle(await response.text(), title);
  if (new Set([...embeds, ...videos]).size > MOST_VIDEOS || posts.length > MOST_POSTS) return {};

  const post = posts.length > 0 ? await checkPost(posts[0]) : null;
  let video = embeds.length > 0 ? await checkVideo(embeds[0]) : null;
  // One that's only linked may be about something else, so it has to be by or with who the story is about.
  if (!video && videos.length > 0 && (!post || ABOUT_VIDEO.test(title))) {
    const linked = await checkVideo(videos[0]);
    const about = linked ? simple(`${linked.title} ${linked.channel}`) : "";
    if (artists.some((artist) => about.includes(artist))) video = linked;
  }
  return { ...(video && { video }), ...(post && { post }), ...(page && { page }) };
};

// Change the number when articles should be read again.
const recall = (url) => getCache().get(`media2-${url}`).catch(() => null);
const remember = (url, media) => getCache().set(`media2-${url}`, media, { ttl: KEPT }).catch((error) => console.error(`media: ${error.message}`));

// Two sites on the same release: one may have the post or video the other doesn't.
const isSameRelease = (one, other, artistsOf) => {
  const [artist] = artistsOf(one);
  return artist && artist === artistsOf(other)[0] && isRelease(one) && isRelease(other) && Math.abs(new Date(one.published) - new Date(other.published)) < 4 * DAY * 1000;
};

// Adds `media` ({ video, post, page }) to stories. An article that's slow or refuses is left for the next time.
const LONGEST = 9000;
export const withMedia = async (stories, artistsOf) => {
  const deadline = new Promise((resolve) => setTimeout(resolve, LONGEST, null));
  const found = await Promise.all(
    stories.map(async (story) => {
      if (story.isSerious) return story;
      const find = async () => {
        const saved = await recall(story.url);
        if (saved) return saved;
        const media = await findMedia(story, artistsOf(story));
        await remember(story.url, media);
        return media;
      };
      const media = await Promise.race([find().catch((error) => console.error(`media, ${story.source}: ${error.message}`)), deadline]);
      return media && Object.keys(media).length > 0 ? { ...story, media } : story;
    })
  );
  return found.map((story) => {
    if (story.media?.video || story.isSerious) return story;
    const same = found.filter((other) => other !== story && other.media && isSameRelease(story, other, artistsOf));
    const video = same.find(({ media }) => media.video)?.media.video;
    const post = story.media?.post ?? same.find(({ media }) => media.post)?.media.post;
    return video || post ? { ...story, media: { ...story.media, ...(video && { video }), ...(post && { post }) } } : story;
  });
};
