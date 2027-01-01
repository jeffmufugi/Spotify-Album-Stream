import { CITY_CHOICES, kmBetween } from "./bigCities.js";

// Small shows and parties near a city: from Ticketmaster (see api/_events.js), and the ones picked by hand on
// the admin page (see supabase/events.sql). An event is { id, title, url, at, venue, city, price, currency, kind, isPick }.
// `at` is the time at the venue, and midnight when it isn't known.
export const EVENT_CITIES = [{ name: "Washington DC", lat: 38.91, lon: -77.04 }, ...CITY_CHOICES];
const REACH = 110; // km, the same as for tours

// The closest city events are looked up for, or undefined. Only its name leaves the browser.
export const cityNear = (area) => {
  if (!area) return undefined;
  const [closest] = EVENT_CITIES.map((city) => ({ city, km: kmBetween(city, area) })).sort((a, b) => a.km - b.km);
  return closest.km < REACH ? closest.city.name : undefined;
};

// Ticketmaster doesn't say how big a venue is, so this goes by its name.
const BIG = /\b(arena|stadium|amphitheat(er|re)|pavilion|coliseum|colosseum|ballpark|speedway|fairgrounds?|dome|jiffy lube live|madison square garden|nationals park)\b/i;
export const isBig = ({ venue }) => BIG.test(venue);

export const CHEAP = 30;
const isCheap = ({ price, currency = "USD" }) => typeof price === "number" && price <= CHEAP && currency === "USD";
export const FILTERS = {
  Smaller: (event) => !isBig(event),
  Free: ({ price }) => price === 0,
  [`$${CHEAP} or less`]: isCheap,
  Parties: ({ kind }) => kind === "party",
  "Big venues": isBig,
};

const two = (number) => String(number).padStart(2, "0");
const clock = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
// Still listed for three hours after it starts, or all day without a time.
export const isAhead = ({ at }, now = new Date()) =>
  at.slice(11, 16) === "00:00" ? at.slice(0, 10) >= clock(now).slice(0, 10) : at > clock(new Date(now - 3 * 60 * 60 * 1000));

const bySoonest = (a, b) => a.at.localeCompare(b.at);
// Both lists as one, without the events that are in both.
export const mergeEvents = (picks, listed, now) => {
  const links = new Set(picks.map(({ url }) => url));
  return [...picks, ...listed.filter(({ url }) => !links.has(url))].filter((event) => isAhead(event, now)).sort(bySoonest);
};
// The first few to show. Picks always make it, as there are far fewer of them.
export const firstFew = (events, most) =>
  [...events.filter(({ isPick }) => isPick), ...events.filter(({ isPick }) => !isPick)].slice(0, most).sort(bySoonest);

export const sayPrice = ({ price, currency = "USD" }) => {
  if (typeof price !== "number") return "";
  if (price === 0) return "Free";
  return `from ${new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: Number.isInteger(price) ? 0 : 2 }).format(price)}`;
};

const SITES = { "partiful.com": "Partiful", "posh.vip": "Posh", "ticketmaster.com": "Ticketmaster", "universe.com": "Universe", "eventbrite.com": "Eventbrite", "dice.fm": "DICE", "ra.co": "Resident Advisor", "luma.com": "Luma", "lu.ma": "Luma" };
export const siteOf = (url) => {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return Object.entries(SITES).find(([site]) => host === site || host.endsWith(`.${site}`))?.[1] ?? host;
  } catch {
    return "";
  }
};
