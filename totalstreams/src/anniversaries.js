// Which famous albums have their anniversary today, or else around now (see scripts/anniversaries.mjs).
const DAY = 24 * 60 * 60 * 1000;
const BACK = 6;
const AHEAD = 6;
const MOST = 6;

// Every tenth year is a bigger deal than every fifth.
const weight = (years) => (years % 10 === 0 ? 3 : years % 5 === 0 ? 1.5 : 0);

// `days` has { "11-22": [{ year, name, artist, id, apple, fame }] }, the most famous first. The first one returned leads:
// one from today, or else the most famous around now, where being close and a round birthday count too. The others follow by date.
export const pickAnniversaries = (days, now = new Date()) => {
  const on = (offset) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
    const key = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return (days[key] ?? []).map((album, place) => ({ ...album, at: `${album.year}-${key}`, offset, place, years: date.getFullYear() - album.year })).filter(({ years }) => years > 0);
  };
  const closest = [0];
  for (let step = 1; step <= Math.max(BACK, AHEAD); step += 1) closest.push(...(step <= BACK ? [-step] : []), ...(step <= AHEAD ? [step] : []));
  const all = closest.flatMap(on);
  if (all.length === 0) return [];
  const score = ({ offset, years, fame = 0 }) => (offset === 0 ? 100 : 0) - Math.abs(offset) + weight(years) + fame / 8;
  const [lead, ...others] = all.toSorted((a, b) => score(b) - score(a)).slice(0, MOST);
  return [lead, ...others.sort((a, b) => a.offset - b.offset || a.place - b.place)];
};

// "30 years old today", "turned 30 on Monday", "turns 30 tomorrow".
export const sayBirthday = ({ years, offset }, now = new Date()) => {
  if (offset === 0) return `${years} ${years === 1 ? "year" : "years"} old today`;
  const day = offset === -1 ? "yesterday" : offset === 1 ? "tomorrow" : `on ${new Date(now.getTime() + offset * DAY).toLocaleDateString("en-US", { weekday: "long" })}`;
  return `${offset < 0 ? "turned" : "turns"} ${years} ${day}`;
};
