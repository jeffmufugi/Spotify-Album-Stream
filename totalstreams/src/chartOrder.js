import { shortName } from "./songNames.js";

// Five from a chart to put in order, the most streamed first. Two that are too close to call don't meet.
export const SIZE = 5;
const APART = 1.03;
export const pickFive = (list, random = Math.random) => {
  const waiting = [...list];
  const picked = [];
  while (picked.length < SIZE && waiting.length > 0) {
    const [one] = waiting.splice(Math.floor(random() * waiting.length), 1);
    if (picked.every(({ streams }) => Math.max(streams, one.streams) / Math.min(streams, one.streams) >= APART)) picked.push(one);
  }
  return picked;
};

export const inOrder = (five) => five.toSorted((a, b) => b.streams - a.streams);

const LINES = ["None in place. The chart had other plans.", "One in place.", "Two in place.", "Three in place. Not bad.", "", "All five. You know your charts."];
// What the order they chose says, and a fact about the songs or albums in it.
export const orderLine = (chosen) => {
  const real = inOrder(chosen);
  const right = chosen.filter((item, index) => item === real[index]).length;
  const times = real[0].streams / real.at(-1).streams;
  const more = times >= 2 ? `${times.toFixed(1).replace(".0", "")} times as many streams as` : `${Math.round((times - 1) * 100)}% more streams than`;
  return { right, line: LINES[right], fact: `${shortName(real[0].name)} has ${more} ${shortName(real.at(-1).name)}.` };
};

// "5.7B"
export const shortCount = (count) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(count);
