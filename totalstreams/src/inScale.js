// How a trending number compares with what songs normally get, in one line.
// The facts are from Luminate's 2025 year-end report, which counts 253 million songs on all streaming services:
// 88% got fewer than 1,000 streams that year, and about 5,000 got more than 50 million.
export const SOURCE = "https://luminatedata.com/wp-content/uploads/2026/01/2025-Year-End-Music-Report-1.2026.pdf";
const NORMAL = "88% of all songs got fewer than that in all of 2025.";
const RARE = 50_000_000;
const DAY = 24 * 60 * 60; // Seconds

const every = (seconds) => {
  if (seconds < 1.5) return "second";
  return seconds < 120 ? `${Math.round(seconds)} seconds` : `${Math.round(seconds / 60)} minutes`;
};

const paceOf = (day) => (day >= 100_000 ? `That's 1,000 streams every ${every(DAY / (day / 1000))}. ${NORMAL}` : null);

const yearOf = (day) => {
  const days = Math.ceil(RARE / day);
  return days > 1 && days <= 100 ? `At this pace it gets 50 million in ${days} days. Only about 5,000 of 253 million songs got that in all of 2025.` : null;
};

// For a song's streams in one day. The two lines take turns down the list.
export const songInScale = (day, index) => (index % 2 === 1 && yearOf(day)) || paceOf(day);

// For an album: how much it gets a day when that's known, or its least played song.
export const albumInScale = (tracks, day, index) => {
  const least = tracks?.length > 1 ? tracks.reduce((a, b) => (b.streams < a.streams ? b : a)) : null;
  const leastLine = least?.streams >= 2000 ? `Even its least played song has ${least.streams.toLocaleString("en-US")}. 88% of all songs got fewer than 1,000 in all of 2025.` : null;
  const dayLine = day >= 100_000 ? `It gets 1,000 streams every ${every(DAY / (day / 1000))}. ${NORMAL}` : null;
  return index % 2 === 1 ? dayLine ?? leastLine : leastLine ?? dayLine;
};
