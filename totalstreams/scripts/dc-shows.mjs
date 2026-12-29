// Concerts at The Anthem in Washington DC, from the calendar on its website, read once per update.
// Its robots.txt allows this. Several other venues in the area refuse it or their terms rule it out, so
// check both before adding one. Uses no RapidAPI requests.
import { findByName } from "../api/_artists.js";
import { simple } from "../src/words.js";

const CALENDAR = "https://theanthemdc.com/calendar/";
const VENUE = { city: "Washington DC", venue: "The Anthem", lat: 38.88, lon: -77.02 };
const NOT_CONCERTS = /at dc flight|comedy|podcast|squad|new year/i;

const ask = async (url) => {
  const response = await fetch(url, { headers: { "User-Agent": "music-stats-site/1.0" }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return response;
};

const CODES = { amp: "&", quot: '"', apos: "'", nbsp: " " };
const decode = (text) =>
  text
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) => String.fromCodePoint(parseInt(code, hex ? 16 : 10)))
    .replace(/&(\w+);/g, (all, name) => CODES[name] ?? all)
    .trim();

// The calendar leaves out the year, and only lists what's ahead.
const dayOf = (text, today) => {
  const [month, day] = text.trim().split("/");
  const year = Number(today.slice(0, 4));
  const date = `${year}-${month}-${day}`;
  return date >= today ? date : `${year + 1}-${month}-${day}`;
};

const readCalendar = (page) => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  return page
    .split('<div class="event">')
    .slice(1)
    .flatMap((event) => {
      const date = event.match(/event__date">\s*(\d\d\/\d\d)\s*</)?.[1];
      const [, url, title] = event.match(/<h3><a href="(https:\/\/theanthemdc\.com\/event\/[^"]+)">([^<]+)</) ?? [];
      if (!date || !title || NOT_CONCERTS.test(title)) return [];
      // "TINASHE – THE SHOW MUST GO ON", "Ashe: The Girl of Your Dreams Tour"
      const artist = decode(title).split(/:\s| [–—-] | with /)[0].trim();
      return [{ artist, at: `${dayOf(date, today)}T20:00-05:00`, url }];
    });
};

// The artist's name and photo, from Spotify's public embeds.
const lookUp = async (artistId) => {
  const { title, thumbnail_url: photo } = await (
    await ask(`https://open.spotify.com/oembed?url=https://open.spotify.com/artist/${artistId}`)
  ).json();
  return { artistId, artist: title, image: photo?.replace(/^https:\/\/[^/]+/, "https://i.scdn.co") };
};

// Each artist's shows there: [{ artistId, artist, image, dates }]. Leaves out who can't be found on
// Spotify for certain. `known` are artists already looked up, and `before` is last time's answer.
export const fetchDcShows = async (known, before = []) => {
  const shows = readCalendar(await (await ask(CALENDAR)).text());
  if (shows.length === 0) throw new Error("The Anthem's calendar couldn't be read");

  const found = new Map([...before, ...known].map((entry) => [simple(entry.artist), entry]));
  const names = [...new Set(shows.map(({ artist }) => artist))];
  const unknown = names.filter((name) => !found.has(simple(name)));
  const ids = {};
  const waiting = [];
  for (let at = 0; at < unknown.length; at += 4) waiting.push({ some: unknown.slice(at, at + 4), tries: 0 });
  const work = async () => { // Wikidata gives up on long lists, and at busy times
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      try {
        Object.assign(ids, await findByName(next.some));
      } catch (error) {
        if (next.tries < 2) waiting.push({ ...next, tries: next.tries + 1 });
        else console.warn(`${next.some}: ${error.message}`);
      }
    }
  };
  await Promise.all([work(), work(), work()]);
  const artists = [];
  for (const name of names) {
    const entry =
      found.get(simple(name)) ??
      (ids[name] && (await lookUp(ids[name]).catch((error) => console.warn(`${name}: ${error.message}`))));
    if (!entry || simple(entry.artist) !== simple(name)) continue;
    const { artistId, artist, image } = entry;
    const dates = shows.filter((show) => show.artist === name).map(({ at, url }) => ({ id: url, at, ...VENUE, url }));
    artists.push({ artistId, artist, image, dates });
  }
  return artists;
};
