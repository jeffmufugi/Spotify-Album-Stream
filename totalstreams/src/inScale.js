// How a trending number compares with what songs normally get: one line a slide, each about something else.
// The facts are from Luminate's 2025 year-end report, pages 11, 15 and 16. It counts all streaming services:
// 5.1 trillion streams of 253 million songs, and how many songs got at least so many that year.
export const SOURCE = "https://luminatedata.com/wp-content/uploads/2026/01/2025-Year-End-Music-Report-1.2026.pdf";
const AVERAGE = 20_000;
const TIERS = [
  [1e9, "a billion", "Only 29 songs"],
  [1e8, "100 million", "Only about 5,000 of 253 million songs"],
  [1e7, "10 million", "Only about 70,000 of 253 million songs"],
  [1e6, "a million", "About 1 in 460 songs"],
  [1e5, "100,000", "About 1 in 90 songs"],
];

const number = (value) => Math.round(value).toLocaleString("en-US");
const rough = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 });
const long = new Intl.NumberFormat("en-US", { notation: "compact", compactDisplay: "long", maximumSignificantDigits: 2 });
const about = (value) => (value < 1e6 ? rough : long).format(value); // "70,000", "84 million"
const UNITS = [["seconds", 1 / 86400, 120], ["minutes", 1 / 1440, 120], ["hours", 1 / 24, 48], ["days", 1, 100], ["months", 30.44, 24], ["years", 365.25, Infinity]];
const span = (days) => {
  const [unit, size] = UNITS.find(([, length, most]) => days / length < most);
  return `${Math.max(2, Math.round(days / size))} ${unit}`;
};

// From the streams in one day, which are always 100,000 or more here.
const BY_DAY = [
  (day) => `The average song got about 20,000 streams in all of 2025. This gets that every ${span(AVERAGE / day)}.`,
  (day) => `At this pace it gets 50 million in ${span(5e7 / day)}. Only about 12,000 of 253 million songs got that in all of 2025.`,
  (day) => `${day >= 1e6 ? "99.7" : day >= 5e5 ? "99.6" : "98.8"}% of all songs got less in the whole of 2025 than this gets in one day.`,
  (day) => `That's 1,000 streams every ${span(1000 / day)}. 88% of all songs got 1,000 or fewer in all of 2025.`,
  (day) => `The average song gets about 55 streams a day. This got as many as ${about(day / (AVERAGE / 365))} of them put together.`,
  (day, hundredth) => (hundredth ? `The number 100 song that day got ${number(hundredth)}. This got ${(day / hundredth).toFixed(1)} times as many.` : null),
  (day) => `It passes a million every ${span(1e6 / day)}. About 1 in 460 songs got a million in all of 2025.`,
  (day) => `Nearly half of all songs got 10 streams or fewer in all of 2025. This gets ${number(day / 86400)} every second.`,
  (day) => `At this pace a billion takes ${span(1e9 / day)}. Only 29 songs got a billion in all of 2025.`,
  (day) => `It gets 10 million in ${span(1e7 / day)}. Only about 70,000 of 253 million songs got that in all of 2025.`,
];
// For when there's no number 100 to compare with.
const SPARE = (day) => `At this pace it gets 100 million in ${span(1e8 / day)}. Only about 5,000 of 253 million songs got that in all of 2025.`;

const sum = (tracks) => tracks.reduce((total, { streams }) => total + streams, 0);
// From an album's songs, for the ones without a daily number.
const BY_SONGS = [
  (tracks) => {
    const least = Math.min(...tracks.map(({ streams }) => streams));
    return least >= 2000 ? `Even its least played song has ${number(least)}. 88% of all songs got 1,000 or fewer in all of 2025.` : null;
  },
  (tracks) => {
    const each = sum(tracks) / tracks.length;
    return each >= AVERAGE * 2 ? `Its songs have ${about(each)} streams each on average. The average song got about 20,000 in all of 2025.` : null;
  },
  (tracks) => {
    const tier = TIERS.find(([least]) => tracks.filter(({ streams }) => streams >= least).length * 2 >= tracks.length);
    if (!tier) return null;
    const [least, name, got] = tier;
    const count = tracks.filter(({ streams }) => streams >= least).length;
    return `${count === tracks.length ? `All ${count} of its songs` : `${count} of its ${tracks.length} songs`} have over ${name}. ${got} got that in all of 2025.`;
  },
  (tracks) => `It would take about ${about(sum(tracks) / AVERAGE)} average songs a whole year to get this many streams.`,
  (tracks) => {
    const top = tracks.reduce((a, b) => (b.streams > a.streams ? b : a));
    const tier = TIERS.find(([least]) => top.streams >= least);
    return tier ? `Its biggest song has ${number(top.streams)}. ${tier[2]} got ${tier[1]} in all of 2025.` : null;
  },
];

const LEAST_A_DAY = 100_000;
// Albums have no number 100 either.
const ALBUM_BY_DAY = [...BY_DAY.filter((kind) => kind(1e6)), SPARE];
const byDay = (turn, day, hundredth) => BY_DAY[turn % BY_DAY.length](day, hundredth) ?? SPARE(day);
const bySongs = (turn, tracks) => {
  for (let step = 0; step < BY_SONGS.length; step += 1) {
    const line = BY_SONGS[(turn + step) % BY_SONGS.length](tracks);
    if (line) return line;
  }
  return null;
};

// `from` starts one list further along than another, so the same song doesn't get the same line in both.
export const songInScale = (day, index, { hundredth, from = 0 } = {}) => (day >= LEAST_A_DAY ? byDay(index + from, day, hundredth) : null);

// `days` has every album's streams a day, in order, or nothing where it isn't known. `tracks` are this one's.
export const albumInScale = (tracks, index, days) => {
  const hasDay = (day) => day >= LEAST_A_DAY;
  const turn = days.slice(0, index).filter((day) => hasDay(day) === hasDay(days[index])).length;
  if (hasDay(days[index])) return ALBUM_BY_DAY[turn % ALBUM_BY_DAY.length](days[index]);
  return tracks?.length > 1 && sum(tracks) >= AVERAGE * 2 ? bySongs(turn, tracks) : null;
};
