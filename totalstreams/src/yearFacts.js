import { shortCount } from "./shortCount.js";

// The questions in "The year in numbers". Each has five to pick from, saved by scripts/chart-year.mjs, and the first is the answer.
const weeks = (count) => `${count} week${count === 1 ? "" : "s"}`;
const ALL = {
  topTens: {
    ask: () => "Who had the most top 10 hits?",
    by: "count",
    unit: "top 10 songs",
    show: ({ count }) => String(count),
    fact: ({ artist, count }, year) => `${artist} had ${count} songs in the US top 10 in ${year}.`,
    more: ({ atOnce, count }) => (atOnce > 2 && atOnce < count ? `${atOnce} of them got there in the same week.` : atOnce === count && count > 2 ? "All of them got there in the same week." : ""),
  },
  debuts: {
    ask: () => "Which album had the biggest first week?",
    by: "units",
    unit: "in its first week",
    show: ({ units }) => shortCount(units),
    fact: ({ name, units }, year, isFirst) => `${name} opened with ${units.toLocaleString("en-US")} in the US${isFirst ? `, the biggest first week of ${year}` : ""}.`,
    more: () => "That's sales and streams together.",
  },
  songWeeks: {
    ask: () => "Which song was No.\u00a01 the longest?",
    by: "weeks",
    unit: "at No. 1",
    show: ({ weeks }) => String(weeks),
    label: ({ weeks }) => (weeks === 1 ? "week" : "weeks"),
    fact: ({ name, weeks: count }, year) => `${name} was No. 1 in the US for ${weeks(count)} of ${year}.`,
    more: ({ weeks: count }) => (count >= 26 ? "That's more than half the year." : ""),
  },
  albumWeeks: {
    ask: () => "Which album was No.\u00a01 the longest?",
    by: "weeks",
    unit: "at No. 1",
    show: ({ weeks }) => String(weeks),
    label: ({ weeks }) => (weeks === 1 ? "week" : "weeks"),
    fact: ({ name, weeks: count }, year) => `${name} was the No. 1 album in the US for ${weeks(count)} of ${year}.`,
    more: () => "",
  },
};

// The ones with five to pick from, as [{ key, ask, list, … }].
export const questionsOf = (chartYear) => Object.entries(ALL).flatMap(([key, question]) => (chartYear?.facts[key]?.length === 5 ? [{ key, ...question, list: chartYear.facts[key] }] : []));

// What one of the five did: "Drake had 10 songs in the US top 10 in 2026. 9 of them got there in the same week."
export const sayFact = (question, item, year) => [question.fact(item, year, item === question.list[0]), question.more(item)].filter(Boolean).join(" ");

// Whether they had it, or how far off they were.
export const sayGuess = (question, guess) => {
  const place = question.list.indexOf(guess);
  if (place === 0) return "You got it.";
  const [first] = question.list;
  return place === 1 ? `Close. It was ${first.name ?? first.artist}.` : `No, it was ${first.name ?? first.artist}.`;
};
