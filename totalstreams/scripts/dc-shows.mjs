// Concerts around Washington DC, from the calendars on the venues' own websites. Each is read once per
// update, says who is asking, and uses no RapidAPI requests.
// Before adding a venue, check that its robots.txt and terms allow this. These don't: Live Nation's
// (Jiffy Lube Live, the Fillmore, the Warner), Union Stage Presents (Union Stage, the Howard, Jammin
// Java, Pearl Street), the Birchmere and CFG Bank Arena.
import { findKnown } from "../api/_artists.js";
import { simple } from "../src/words.js";

const NOT_CONCERTS =
  /at dc flight|comedy|podcast|squad|new year|tribute|party|burlesque|drag|celebration of|conversation with|book tour|\bfest\b|festival|day pass|only$|\bvs\.? |\brave\b|experience|dj night|singalong|karaoke/i;

const ask = async (url) => {
  const response = await fetch(url, { headers: { "User-Agent": "music-stats-site/1.0" }, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return response;
};

const CODES = { amp: "&", quot: '"', apos: "'", nbsp: " " };
const decode = (text) =>
  text
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) => String.fromCodePoint(parseInt(code, hex ? 16 : 10)))
    .replace(/&(\w+);/g, (all, name) => CODES[name] ?? all)
    .replace(/\s+/g, " ")
    .trim();

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const two = (number) => String(number).padStart(2, "0");

// "01/23", "Mon 11 Jan" or "Jun 03, 2027" as "2027-01-23". Calendars only list what's ahead, so the
// year is the next one with that day. Some leave the year out, or still show the old one.
const toDay = (text) => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  const name = `(?<month>${MONTHS.join("|")})[a-z]*\\.?`;
  const { month, day } =
    (text.match(/(?<month>\d\d?)\/(?<day>\d\d?)/) ??
      text.match(new RegExp(`\\b${name}\\s+(?<day>\\d\\d?)\\b`, "i")) ??
      text.match(new RegExp(`\\b(?<day>\\d\\d?)\\s+${name}`, "i")))?.groups ?? {};
  if (!month) return undefined;
  const date = `${two(Number(month) || MONTHS.indexOf(month.toLowerCase()) + 1)}-${two(day)}`;
  const year = Number(today.slice(0, 4));
  return `${year}-${date}` >= today ? `${year}-${date}` : `${year + 1}-${date}`;
};

// Every match of `pattern`, whose groups are named url, title and date.
const readAll = (pattern) => (page) => [...page.matchAll(pattern)].map(({ groups }) => groups);
// The same, but a match can't run into the next event, which starts with `start`.
const readEach = (start, pattern) => (page) => page.split(start).slice(1).flatMap((event) => event.match(pattern)?.groups ?? []);

// The Atlantis and the Lincoln share a design.
const readList = readEach(
  /<div[^>]*class="event-list-item[^"]*"/,
  /class="item-date[^>]*>(?<date>[\s\S]*?)<\/p>[\s\S]*?class="item-title[^>]*>(?<title>[^<]+)<[\s\S]*?href="(?<url>https:[^"]+\/e\/[^"]+)"/
);

const VENUES = [
  {
    venue: "The Anthem", city: "Washington DC", lat: 38.88, lon: -77.02,
    calendar: "https://theanthemdc.com/calendar/",
    read: readEach('<div class="event">', /event__date">\s*(?<date>\d\d\/\d\d)\s*<[\s\S]*?<h3><a href="(?<url>https:\/\/theanthemdc\.com\/event\/[^"]+)">(?<title>[^<]+)</),
  },
  {
    venue: "9:30 Club", city: "Washington DC", lat: 38.92, lon: -77.02,
    calendar: "https://www.930.com/",
    read: readEach(/class="list-view-item card/, /<a href="(?<url>https:\/\/www\.930\.com\/e\/[^"]+)"[\s\S]*?class="dates">(?<date>[\s\S]*?)<\/time>[\s\S]*?event-name headliners">(?<title>[\s\S]*?)<\/h3>/),
  },
  { venue: "The Atlantis", city: "Washington DC", lat: 38.92, lon: -77.02, calendar: "https://theatlantis.com/", read: readList },
  { venue: "Lincoln Theatre", city: "Washington DC", lat: 38.92, lon: -77.03, calendar: "https://www.thelincolndc.com/", read: readList },
  {
    venue: "Echostage", city: "Washington DC", lat: 38.92, lon: -76.97,
    calendar: "https://echostage.com/",
    read: readEach(/<h3 id="n2-ss/, /^[^>]*>(?<title>[\s\S]*?)<\/h3>[\s\S]*?day, (?<date>\w+ \d+), \d{4}[\s\S]*?href="(?<url>https:[^"]+)"/),
  },
  {
    venue: "Merriweather Post Pavilion", city: "Columbia, MD", lat: 39.21, lon: -76.86,
    calendar: "https://merriweathermusic.com/",
    read: readAll(/event__title-container" href="(?<url>[^"]+)"><h3>(?<title>[^<]+)<\/h3>[\s\S]*?<\/a>\s*<h5>(?<date>[^<]+)</g),
  },
  {
    venue: "Baltimore Soundstage", city: "Baltimore", lat: 39.29, lon: -76.61,
    calendar: "https://www.baltimoresoundstage.com/calendar/",
    read: (page) =>
      readEach(/(?=data-start=")/, /data-start="\d{4}-(?<date>\d\d-\d\d)[\s\S]*?<h2>\s*<a href="(?<url>[^"]+)">\s*<span class="title">(?<title>[^<]+)</)(page)
        .map((show) => ({ ...show, date: show.date.replace("-", "/") })),
  },
];

// Who might be playing, from a title such as "TINASHE – THE SHOW MUST GO ON", "Ashe: The Girl of Your
// Dreams Tour" or "Leon Bridges Presents: The Happiness Anytime Tour". The likeliest comes first.
const namesIn = (title) => {
  const main = title
    .replace(/^an evening with /i, "")
    .replace(/\s*(\[[^\]]*\]|\([^)]*\)|\*+)/g, "")
    .split(/:\s| [–—-] | \| | with | w\/ | presents\b/i)[0]
    .trim();
  const names = [main, main.split(/ & | and friends/i)[0].trim()];
  // "NORA EN PURE" is listed as "Nora En Pure".
  const inCaps = names.filter((name) => name.includes(" ") && name === name.toUpperCase());
  const spelled = inCaps.map((name) => name.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (start) => start.toUpperCase()));
  return [...new Set([...names, ...spelled])].filter(Boolean);
};

const readVenue = async ({ calendar, read, ...place }) => {
  const seen = new Set();
  const shows = read(await (await ask(calendar)).text()).flatMap(({ title: raw, date, url }) => {
    const title = decode(raw);
    const day = toDay(decode(date));
    const id = `${day} ${title}`;
    if (!day || NOT_CONCERTS.test(title) || seen.has(id)) return [];
    seen.add(id);
    return [{ names: namesIn(title), date: { id: `${url}#${day}`, at: `${day}T20:00-05:00`, ...place, url } }];
  });
  if (shows.length === 0) throw new Error(`${place.venue}'s calendar couldn't be read`);
  return shows;
};

// The artist's name and photo, from Spotify's public embeds.
const lookUp = async (artistId) => {
  const { title, thumbnail_url: photo } = await (
    await ask(`https://open.spotify.com/oembed?url=https://open.spotify.com/artist/${artistId}`)
  ).json();
  return { artistId, artist: title, image: photo?.replace(/^https:\/\/[^/]+/, "https://i.scdn.co") };
};

// Runs `work` on everything in `list`, a few at a time and up to three times each.
const each = async (list, atOnce, work) => {
  const waiting = list.map((item) => ({ item, tries: 1 }));
  const next = async () => {
    for (let job = waiting.shift(); job; job = waiting.shift()) {
      try {
        await work(job.item);
      } catch (error) {
        if (job.tries < 3) waiting.push({ ...job, tries: job.tries + 1 });
        else console.warn(`${job.item}: ${error.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: atOnce }, next));
};

// Each artist's shows there: [{ artistId, artist, image, pages, dates }]. Leaves out who can't be found
// on Spotify for certain. `known` are artists already looked up, and `before` is last time's answer,
// which also stands in for a venue that can't be read.
export const fetchDcShows = async (known, before = []) => {
  const lists = await Promise.all(
    VENUES.map((place) =>
      readVenue(place).catch((error) => {
        console.warn(`Kept last time's shows. ${error.message}`);
        return before.flatMap(({ artist, dates }) =>
          dates.filter(({ venue }) => venue === place.venue).map((date) => ({ names: [artist], date }))
        );
      })
    )
  );
  const shows = lists.flat();

  const found = new Map(before.filter(({ pages }) => pages).map(({ artistId, artist, image, pages }) => [simple(artist), { artistId, artist, image, pages }]));
  const names = [...new Set(shows.flatMap((show) => show.names))].filter((name) => !found.has(simple(name)));
  const groups = []; // Wikidata gives up on long lists, and at busy times
  for (let at = 0; at < names.length; at += 4) groups.push(names.slice(at, at + 4));
  const matches = {};
  await each(groups, 3, async (group) => Object.assign(matches, await findKnown(group)));

  const photos = new Map(known.map((entry) => [entry.artistId, entry]));
  await each(Object.keys(matches), 4, async (name) => {
    const { id, pages } = matches[name];
    const { artistId, artist, image } = photos.get(id) ?? (await lookUp(id));
    if (simple(artist) === simple(name)) found.set(simple(name), { artistId, artist, image, pages });
  });

  const artists = new Map();
  for (const { names, date } of shows) {
    const entry = names.map((name) => found.get(simple(name))).find(Boolean);
    if (!entry) continue;
    if (!artists.has(entry.artistId)) artists.set(entry.artistId, { ...entry, dates: [] });
    artists.get(entry.artistId).dates.push(date);
  }
  for (const { dates } of artists.values()) dates.sort((a, b) => a.at.localeCompare(b.at));
  return [...artists.values()];
};
