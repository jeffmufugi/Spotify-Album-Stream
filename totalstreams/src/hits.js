// What a hit did in its own year and does now, from public/years.json.
const OLD = 10; // Years until a song counts as old

const FAR = 20; // Places
const MORE = 1.25; // Times as many plays, so that their covers clearly differ in size

// The hits that traded places with another of their year, each under its first year or the one after if it was bigger then:
// { year, place, daily, pair, … }. `pair` is the other one: the biggest it has overtaken, or for a year's biggest song, the one
// that has most overtaken it. Not every song of a year is counted, so nothing here says that one is its year's most played.
// `bar` is the biggest song of the latest year.
export const hitsOf = (years) => {
  const found = new Map();
  for (const [year, { songs }] of Object.entries(years)) {
    for (const song of songs) {
      const known = found.get(song.id);
      const isRun = known && Number(year) - known.year === 1 && song.place < known.place;
      if (known && !isRun) continue;
      const bigger = songs.filter(({ place, daily }) => song.place - place >= FAR && song.daily >= MORE * daily).sort((a, b) => a.place - b.place);
      const smaller = songs.filter(({ place, daily }) => place > song.place && daily >= MORE * song.daily).sort((a, b) => b.daily - a.daily);
      found.set(song.id, { ...song, year: Number(year), pair: song.place === 1 ? smaller[0] : bigger[0] });
    }
  }
  const hits = [...found.values()].filter(({ pair }) => pair).sort((a, b) => b.daily - a.daily);
  const last = Math.max(...Object.keys(years).map(Number));
  const bar = years[last].songs.find(({ place }) => place === 1);
  return { hits, last, bar: bar ? { ...bar, year: last } : null };
};

// What's surprising about it. "Another one like it" leads to the next of the same kind.
export const kindOf = ({ place }) => (place === 1 ? "biggest" : "climbed");

const times = (ratio) => {
  if (ratio < 1.5) return "more than";
  const count = ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1).replace(".0", "");
  return count === "2" ? "twice as much as" : `${count} times as much as`;
};

// Two short sentences: then, and now.
export const sayHit = (hit) => {
  const { year, place, pair, daily } = hit;
  if (kindOf(hit) === "biggest") return [`The biggest song of ${year}.`, `Now “${pair.name}”, that year's No. ${pair.place}, is played ${times(pair.daily / daily).replace(/ (than|as)$/, "")}.`];
  return [`Only No. ${place} in ${year}.`, `Now it's played ${times(daily / pair.daily)} that year's No. ${pair.place}, “${pair.name}”.`];
};

// A song of now that it beats: the biggest of the year, or else the closest one below it on today's chart.
export const beatenBy = (hit, { bar, last }, current) => {
  if (last - hit.year < OLD) return null;
  if (bar && hit.daily > bar.daily) return { ...bar, isBar: true };
  return current.filter(({ daily }) => daily < hit.daily).sort((a, b) => b.daily - a.daily)[0] ?? null;
};

// The one it opens with: an old song few saw coming, that's still one of the most played. A new one each day.
const OPENERS = 12;
export const openingHit = ({ hits, last }, now = Date.now()) => {
  const unlikely = hits.filter((hit) => kindOf(hit) === "climbed" && hit.place >= 50 && last - hit.year >= OLD && hit.daily >= 2 * hit.pair.daily).slice(0, OPENERS);
  const list = unlikely.length > 0 ? unlikely : hits;
  return list[Math.floor(now / 86400000) % list.length];
};

// Where to go from a song: an old one with the same kind of story, and one from the same year. `seen` are the IDs they've had.
export const leadsFrom = (hit, { hits, last }, seen) => {
  const isOld = ({ year }) => last - year >= OLD;
  const others = hits.filter((other) => isOld(other) && other.id !== hit.id);
  const fresh = others.filter(({ id }) => !seen.has(id));
  const left = fresh.length > 1 ? fresh : others; // Around again
  const isLike = (other) => kindOf(other) === kindOf(hit) && other.year !== hit.year;
  const like = left.find((other) => isLike(other) && Math.abs(other.year - hit.year) >= OLD) ?? left.find(isLike) ?? left.find(({ year }) => year !== hit.year);
  const sameYear = left.filter(({ year }) => year === hit.year).sort((a, b) => b.place - a.place)[0];
  const nearby = left.filter(({ id, year }) => id !== like?.id && year !== hit.year).sort((a, b) => Math.abs(a.year - hit.year) - Math.abs(b.year - hit.year))[0];
  return [like, sameYear ?? nearby].filter(Boolean);
};
