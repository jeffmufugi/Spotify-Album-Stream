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
    text = text.split(/(?<=[a-z]{2}|\d|[.:?!])(?=[A-Z][a-z])(?!Tube|Tok|Rilla)/)[0];
    if (text.length < 40) return "";
  }
  if (text.length <= LONGEST) return text;
  return `${text.slice(0, LONGEST).replace(/\s+\S*$/, "")}…`;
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
    return {
      id: url,
      url,
      title: plainText(inside(item, "title")),
      description: toDescription(inside(item, "description"), domain),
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
