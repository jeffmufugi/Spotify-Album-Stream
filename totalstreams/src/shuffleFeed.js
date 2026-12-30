import { spreadOut } from "./feed";

// Shuffles what's new from the visitor's artists. It's random, but leans to the artists they saved the most
// from, to newer things, and to what they haven't just seen.
const MONTHS = 90 * 24 * 60 * 60 * 1000;

// In a random order where a weight of 2 makes something twice as likely to come first.
const draw = (items, weigh) =>
  items
    .map((item) => ({ item, luck: Math.random() ** (1 / weigh(item)) }))
    .sort((a, b) => b.luck - a.luck)
    .map(({ item }) => item);

// `last` are the IDs of the artists it used before.
export const drawArtists = (artists, most, last) => draw(artists, ({ id, count = 0 }) => (1 + Math.sqrt(count)) * (last.has(id) ? 0.3 : 1)).slice(0, most);

export const drawItems = (items, artists, seen) =>
  spreadOut(draw(items, ({ id, at }) => (seen.has(id) ? 0.05 : 1) / (1 + Math.max(0, Date.now() - new Date(at)) / MONTHS)), artists);
