import { cityOf, kmBetween } from "./bigCities.js";

export const FEWEST_SHOWS = 5; // Less than this is a festival or two, not a tour

const round = (degrees) => (degrees === undefined ? undefined : Math.round(degrees * 100) / 100);

// An artist's concerts from Spotify's artist overview, which lists the next few and counts them all.
export const toTour = (artist) => {
  const concerts = artist.goods?.events?.concerts;
  return {
    total: concerts?.totalCount ?? 0,
    dates: (concerts?.items ?? [])
      .filter(({ id, date, venue }) => id && date?.isoString && venue?.location?.name)
      .map(({ id, title, festival, date, venue }) => ({
        id,
        at: date.isoString,
        city: cityOf(venue),
        venue: festival ? title : venue.name,
        lat: round(venue.coordinates?.latitude),
        lon: round(venue.coordinates?.longitude),
      })),
  };
};

// The answers are up to a week old, so this leaves out the shows that have been since.
export const upcoming = ({ total, dates }) => {
  const next = dates.filter(({ at }) => new Date(at) > Date.now() - 3 * 60 * 60 * 1000);
  return { total: total - (dates.length - next.length), dates: next };
};

// Whether a show is within 110 km, about 70 miles: Baltimore is near DC, Philadelphia isn't.
export const isNear = (date, area) => Boolean(area) && date.lat !== undefined && kmBetween(date, area) < 110;

// The upcoming shows with more from the venues' own calendars, leaving out days that are listed already.
export const withVenues = (tour, dates) => {
  const listed = upcoming(tour);
  const days = new Set(listed.dates.map(({ at }) => at.slice(0, 10)));
  const more = upcoming({ total: 0, dates }).dates.filter(({ at }) => !days.has(at.slice(0, 10)));
  return { ...listed, dates: [...listed.dates, ...more] };
};

// "8pm", at the venue. Shows without a time yet are listed at midnight or 11:59.
export const showTime = (at) => {
  const [hour, minute] = at.slice(11, 16).split(":").map(Number);
  if (!hour || (hour === 23 && minute === 59)) return "";
  return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""}${hour < 12 ? "am" : "pm"}`;
};

// "in 25 days", counting days on the calendar.
export const countdown = (at) => {
  const today = new Date();
  const days = Math.round((new Date(`${at.slice(0, 10)}T00:00Z`) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
  return days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
};

// The day it is at the venue, wherever the visitor is.
const sameYear = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const otherYear = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export const showDay = (at) => {
  const day = new Date(`${at.slice(0, 10)}T00:00Z`);
  // Early next year needs no year.
  return (day - Date.now() < 300 * 24 * 60 * 60 * 1000 ? sameYear : otherYear).format(day);
};
