// Reads the free news feeds that publications offer (RSS), for api/news.js. They need no key.
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—" };
const decode = (text) =>
  text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/gi, (whole, name) => NAMED[name] ?? whole);
const withoutTags = (html) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const inside = (item, tag) => item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`))?.[1] ?? "";
// Some are encoded twice.
const plainText = (text) => withoutTags(decode(withoutTags(decode(text))));

const LONGEST = 240;
const toDescription = (html, domain) => {
  const first = decode(html).match(/<p>([\s\S]*?)<\/p>/)?.[1]; // The opening paragraph, when there are several
  let text = plainText(first && plainText(first) ? first : html)
    .replace(/^Summary\s+/, "")
    .replace(/\s*(Continue reading|The post )[\s\S]*$/, "")
    .replace(/\s*\[?…\]?$/, "…");
  // Hypebeast runs an article's lines together ("…for 2027He hasn't…"), so keep the first one.
  if (domain === "hypebeast.com") {
    text = text.split(/(?<=[a-z]{2}|\d|[.:?!])(?=[A-Z][a-z])(?!Tube|Tok|Rilla)|(?<=[a-z]{2})(?=\d+ [A-Z][a-z])/)[0];
    if (text.length < 40) return "";
  }
  if (text.length <= LONGEST) return text;
  return `${text.slice(0, LONGEST).replace(/\s+\S*$/, "")}…`;
};

// Up to the last full sentence that fits. "Dec. 27" and "Mr. West" don't end one.
const SENTENCE_END = /(?<!\b(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec|No|Mr|Mrs|Ms|Dr|Jr|Sr|St|vs|feat|ft|[A-Z]))[.!?]["”’)]*(?=\s|$)/g;
const isQuoting = (text) => text.split("“").length > text.split("”").length; // Mid-quote
const wholeSentences = (text, longest) => {
  const end = [...text.matchAll(SENTENCE_END)]
    .map((match) => match.index + match[0].length)
    .filter((index) => index <= longest && !isQuoting(text.slice(0, index)))
    .pop();
  return end ? text.slice(0, end) : "";
};

// The opening lines of the article, for the pop-up: a short excerpt, from the feeds that carry
// them. Leaves out articles marked as being for subscribers.
const INLINE_TAG = /<\/?(?:a|b|em|i|span|strong)\b[^>]*>/g; // No space where these were
const LONGEST_EXCERPT = 480;
const toExcerpt = (item, description) => {
  const body = decode(inside(item, "content:encoded") || inside(item, "description"));
  if (/class="pmc-paywall"/.test(body)) return [];
  const paragraphs = (body.match(/<p[\s>][\s\S]*?<\/p>/g) ?? [body]).map((text) => plainText(text.replace(INLINE_TAG, "")));
  const summary = paragraphs.indexOf("Summary"); // Hypebeast's, which the description comes from
  const excerpt = [];
  let left = LONGEST_EXCERPT;
  for (const paragraph of summary < 0 ? paragraphs : paragraphs.slice(summary + 2)) {
    if (/^The post .* appeared first/.test(paragraph)) break;
    if (paragraph.length < 40 || paragraph === description || /Continue reading/.test(paragraph)) continue;
    const text = wholeSentences(paragraph, left);
    if (text) excerpt.push(text);
    left -= text.length;
    if (text.length < paragraph.length || left < 80) break;
  }
  return excerpt;
};

// Each site's photo at a good size for the page.
const toImage = (item, domain) => {
  const tags = item.match(/<media:(?:content|thumbnail)\s[^>]*>/g) ?? [];
  const photos = tags
    .map((tag) => ({ url: tag.match(/\surl="([^"]+)"/)?.[1], width: Number(tag.match(/\swidth="(\d+)"/)?.[1] ?? 0) }))
    .filter(({ url }) => url)
    .sort((a, b) => b.width - a.width);
  const url = decode(photos[0]?.url ?? decode(inside(item, "description")).match(/<img[^>]*\ssrc="([^"]+)"/)?.[1] ?? "");
  if (domain === "pitchfork.com") return url.replace("/master/pass/", "/16:9/w_1600,c_limit/");
  if (domain === "bbc.co.uk") return url.replace(/\/standard\/\d+\//, "/standard/1024/");
  if (domain === "xxlmag.com") return url && `${url}&w=1400&q=80`;
  if (domain === "hypebeast.com") return url.replace("?w=800&", "?w=1400&");
  return url;
};

export const readFeed = async (address, domain) => {
  const response = await fetch(address, { headers: { "User-Agent": "stream-count/1.0" }, signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error(`The feed answered ${response.status}`);
  const items = (await response.text()).match(/<item\b[\s\S]*?<\/item>/g) ?? [];
  return items.map((item) => {
    const url = decode(inside(item, "link")).trim().replace(/[?&]at_(medium|campaign)=.*$/, "");
    const description = toDescription(inside(item, "description"), domain);
    return {
      id: url,
      url,
      title: plainText(inside(item, "title")),
      description,
      excerpt: toExcerpt(item, description),
      image: toImage(item, domain),
      published: decode(inside(item, "pubDate")),
    };
  });
};

// The photo a page offers for links to it, for feeds without any.
export const findPhoto = async (url) => {
  const response = await fetch(url, { headers: { "User-Agent": "stream-count/1.0" }, signal: AbortSignal.timeout(6000) });
  const tag = (await response.text()).match(/<meta[^>]*property="og:image"[^>]*>/)?.[0];
  return decode(tag?.match(/content="([^"]+)"/)?.[1] ?? "");
};
