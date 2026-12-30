import charts from "../src/charts.json" with { type: "json" };

// Vercel function behind the pictures and words that messages and social apps show for a link. Those apps don't
// run the site's code, so vercel.json sends only them here, and visitors get the site as usual.
// It never uses RapidAPI: it knows the albums in charts.json, and Spotify's embeds have the rest.
const NAME = "Total Stream Count";
const SITE = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "spotify-album-stream.vercel.app"}`;
const DEFAULT = { title: NAME, text: "See how many streams any album, song or artist has. Compare artists, hear previews and follow what's new.", image: `${SITE}/preview.jpg`, isWide: true };
const DAY = 24 * 60 * 60; // Seconds

const isId = (id) => typeof id === "string" && /^[A-Za-z0-9]{22}$/.test(id);
const escape = (text) => String(text).replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt(0)};`);
const albums = new Map([...charts.newReleases, ...charts.topAlbums, ...charts.streamedAlbums, ...charts.trending].map((album) => [album.albumId, album]));

const ask = async (type, id) => {
  if (!isId(id)) throw new Error("Not an id");
  const response = await fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/${type}/${id}`, {
    headers: { "User-Agent": "music-stats-site/1.0" },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Spotify answered ${response.status}`);
  const { title, thumbnail_url: image } = await response.json();
  return { title, image };
};
const bigCover = (url) => url?.replace(/ab67616d0000[0-9a-f]{4}/, "ab67616d0000b273"); // 640px
const bigPhoto = (url) => url?.replace(/ab6761610000[0-9a-f]{4}/, "ab6761610000e5eb");

const pages = {
  album: async ({ id }) => {
    const known = albums.get(id);
    const { title, image } = known ? { title: `${known.name} by ${known.artist}`, image: known.image } : await ask("album", id);
    const streams = known?.streams && `${known.streams.toLocaleString("en-US")} streams on Spotify. `;
    return { title, text: `${streams || ""}See the streams for every song.`, image: bigCover(image) };
  },
  artistinfo: async ({ id }) => {
    const { title, image } = await ask("artist", id);
    return { title, text: `${title}'s top songs, albums, monthly listeners and shows.`, image: bigPhoto(image) };
  },
  vs: async ({ a, b }) => {
    const [first, second] = await Promise.all([ask("artist", a), ask("artist", b)]);
    return { title: `${first.title} vs ${second.title}`, text: "Who has more streams? See them side by side.", image: bigPhoto(first.image) };
  },
  match: () => ({ ...DEFAULT, title: "How well does our music match?", text: "Open this to compare your songs with mine." }),
  game: () => ({ ...DEFAULT, title: "Which has more streams?", text: "Two songs, pick the bigger one. The same ten matchups for everyone, every day." }),
  friend: () => ({ ...DEFAULT, title: "Let's see how our music matches", text: "Accept the invite to compare the artists you follow." }),
};

export default async function handler(req, res) {
  const { page, id, a, b } = req.query;
  let shown = DEFAULT;
  let keep = 7 * DAY;
  try {
    if (Object.hasOwn(pages, page)) shown = await pages[page]({ id, a, b });
  } catch {
    keep = 60 * 60; // The site's own preview for now
  }
  const { title, text, isWide } = shown;
  const image = shown.image ?? DEFAULT.image;
  const tags = { "og:type": "website", "og:site_name": NAME, "og:title": title, "og:description": text, "og:image": image };
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", `public, max-age=3600, s-maxage=${keep}`);
  return res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${escape(title)}</title>
<meta name="description" content="${escape(text)}">
${Object.entries(tags).map(([name, value]) => `<meta property="${name}" content="${escape(value)}">`).join("\n")}
<meta name="twitter:card" content="${isWide ? "summary_large_image" : "summary"}">
</head>
<body><h1>${escape(title)}</h1><p>${escape(text)}</p></body>
</html>
`);
}
