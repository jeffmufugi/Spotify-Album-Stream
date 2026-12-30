import browserStore from "./browserStore";

// "Which has more streams?" Two songs, pick the bigger one. The daily game is the same ten matchups for
// everyone, and changes at midnight in New York. The endless one goes on until the first miss.
export const ROUNDS = 10;
const FIRST_DAY = "2026-12-30"; // Game #1
const DAY = 24 * 60 * 60 * 1000;
export const today = (now = Date.now()) => new Date(now).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const toNumber = (day) => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY);
export const gameNumber = (day) => toNumber(day) - toNumber(FIRST_DAY) + 1;

// How many times bigger the winner is, from the easy start to the close end.
const GAPS = [[2, 6], [2, 6], [1.7, 4], [1.45, 2.5], [1.35, 2.2], [1.25, 1.9], [1.2, 1.7], [1.12, 1.5], [1.08, 1.35], [1.05, 1.28]];
const gapOf = (a, b) => Math.max(a.streams, b.streams) / Math.min(a.streams, b.streams);

// The first two songs in `order` that fit the gap. It widens when none do.
const findPair = (order, [low, high]) => {
  for (let widen = 0; widen < 6; widen += 1) {
    const [least, most] = [1 + (low - 1) / (1 + widen * 0.4), high * (1 + widen)];
    for (const [index, a] of order.entries()) {
      const b = order.slice(index + 1).find((song) => song.artist !== a.artist && gapOf(a, song) >= least && gapOf(a, song) <= most);
      if (b) return [a, b];
    }
  }
  return null;
};

// The same number from 0 to 1 for the same text, in every browser.
const chance = (text) => {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
};

export const makeDaily = (day, songs) => {
  let order = songs.map((song) => ({ song, at: chance(`${day} ${song.id}`) })).sort((a, b) => a.at - b.at).map(({ song }) => song);
  return GAPS.map((gap, round) => {
    const [a, b] = findPair(order, gap);
    order = order.filter((song) => song !== a && song !== b);
    return chance(`${day} side ${round}`) < 0.5 ? [a, b] : [b, a];
  });
};

// The next endless matchup, closer as the score goes up, without the songs of the last few.
export const makeNext = (score, recent, songs) => {
  const order = songs.filter(({ id }) => !recent.includes(id)).map((song) => ({ song, at: Math.random() })).sort((a, b) => a.at - b.at).map(({ song }) => song);
  const pair = findPair(order, GAPS[Math.min(Math.floor(score / 2), GAPS.length - 1)]);
  return Math.random() < 0.5 ? pair : pair.toReversed();
};

export const isRight = ([a, b], side) => [a, b][side].streams >= [a, b][1 - side].streams;

// Today's game as this browser has it: the matchups, so new counts don't change them halfway, and the picks so far.
const isGame = (saved) => typeof saved?.day === "string" && Array.isArray(saved.pairs) && saved.pairs.length === ROUNDS && Array.isArray(saved.picks);
const daily = browserStore("dailyGame", null, isGame);
export const useDaily = daily.use;
export const openDaily = (songs) => {
  const day = today();
  if (daily.get()?.day !== day) {
    const pairs = makeDaily(day, songs).map((pair) => pair.map(({ id, name, artist, artistId, albumId, image, streams, preview }) => ({ id, name, artist, artistId, albumId, image, streams, preview })));
    daily.set({ day, pairs, picks: [] });
  }
  return daily.get();
};
export const resultsOf = ({ pairs, picks }) => picks.map((side, round) => isRight(pairs[round], side));

const NOTHING = { best: 0, bestDaily: 0, streak: 0, longest: 0, last: null };
const record = browserStore("gameRecord", NOTHING, (saved) => Object.keys(NOTHING).every((key) => key === "last" || Number.isFinite(saved?.[key])));
export const useRecord = record.use;
// A streak still counts while today's game is open.
export const streakOf = ({ streak, last }, day = today()) => (last && toNumber(day) - toNumber(last) <= 1 ? streak : 0);

export const pickDaily = (side) => {
  const game = daily.get();
  if (game.picks.length >= ROUNDS) return;
  const next = { ...game, picks: [...game.picks, side] };
  daily.set(next);
  const now = record.get();
  if (next.picks.length < ROUNDS || now.last === game.day) return;
  const streak = streakOf(now, game.day) + 1;
  record.set({ ...now, streak, longest: Math.max(streak, now.longest), last: game.day, bestDaily: Math.max(now.bestDaily, resultsOf(next).filter(Boolean).length) });
};
export const finishEndless = (score) => {
  if (score > record.get().best) record.set({ ...record.get(), best: score });
};
