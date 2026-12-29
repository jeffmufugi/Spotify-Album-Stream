import { cityOf } from "./bigCities.js";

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
