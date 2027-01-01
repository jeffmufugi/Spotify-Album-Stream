// What the songs of a year say about it. `first` was the biggest in the US that year, and `songs` are in the order they're played today.
// Not every song of a year has its plays counted, so the first of them is only "one of" the most played.
export const FIRST_YEAR = 1960;
export const LAST_YEAR = 2026;
export const isYear = (year) => Number.isInteger(year) && year >= FIRST_YEAR && year <= LAST_YEAR;

// Until they pick one, a year with a good story. A new one each day.
const STORIES = [1999, 1983, 2005, 1977, 1997, 2012, 1991, 1967, 2003, 1985];
export const storyYear = (now = Date.now()) => STORIES[Math.floor(now / 86400000) % STORIES.length];

const withoutGuests = (artist) => artist.replace(/ feat\. .*$/, "");
export const yearLine = (year, { first, songs: [top] }, now = new Date().getFullYear()) =>
  top.place === 1
    ? `${top.name} was the biggest song in the US in ${year}. It's still one of the most played from that year.`
    : `In ${year} the biggest song in the US was ${first.name} by ${withoutGuests(first.artist)}. ${top.name} was No. ${top.place}. ${now - year > 1 ? `${now - year} years on, it's` : "It's"} one of the most played from that year.`;

// "27 times a second", "9 times a minute"
export const pace = (daily) => {
  const second = daily / 86400;
  return second >= 2 ? `${Math.round(second)} times a second` : `${Math.round(second * 60)} times a minute`;
};

// How a song that was a hit in `year` is doing on the chart it only just reached.
export const comebackLine = ({ name, year, where, days, date }) => {
  const age = Number(date.slice(0, 4)) - year;
  const chart = `Spotify's daily top 200 ${where}`;
  return days === 1
    ? `${name} was a hit in ${year}. ${age} years later, it just had its first day ever on ${chart}.`
    : `${name} was a hit in ${year}. ${age} years later, it's on ${chart}, where it has only ever spent ${days} days.`;
};
