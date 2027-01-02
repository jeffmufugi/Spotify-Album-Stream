import { keyOf } from "./albumKey.js";

const YEAR = 365 * 24 * 60 * 60 * 1000;

// The biggest weeks of the past year, from public/numberones.json: every album whose first week at No. 1 in the US was in it, with
// what it sold that week. One that was there before, such as last year's hit, had its big week then. Weeks at No. 1 are all added up.
export const salesOf = (years, size, now = Date.now()) => {
  const found = new Map();
  for (const year of Object.keys(years).sort()) {
    for (const [artistId, name, date, units, weeks] of years[year]) {
      const key = keyOf({ name, artistId });
      const known = found.get(key);
      if (known) known.weeks += weeks;
      else found.set(key, { artistId, name, date, units, weeks });
    }
  }
  return [...found.values()].filter(({ date, units }) => units > 0 && now - Date.parse(date) < YEAR).sort((a, b) => b.units - a.units).slice(0, size);
};

// The two biggest weeks that an album's own still beats when they're added up, or null for the smaller ones.
export const beatsTogether = (album, albums) => {
  let best = null;
  const others = albums.filter(({ units }) => units < album.units);
  for (const [at, one] of others.entries()) {
    for (const two of others.slice(at + 1)) {
      const sum = one.units + two.units;
      if (sum < album.units && sum > (best?.sum ?? 0)) best = { sum, pair: [one, two] };
    }
  }
  return best?.pair ?? null;
};
