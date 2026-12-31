// What's said beside the stars. Ratings are out of ten halves.
export const FEWEST_FOR_SCORE = 5;

const MEANINGS = ["Didn't like it", "A song or two", "Good, not great", "Keep coming back to it", "One of my favorites"];
export const meaningOf = (stars) => MEANINGS[Math.ceil(stars / 2) - 1];

const add = (numbers) => numbers.reduce((sum, n) => sum + n, 0);
const plural = (number, word) => `${number.toLocaleString("en-US")} ${word}${number === 1 ? "" : "s"}`;

// How far the album is from a score or, once it has one, where the visitor's own rating stands among the others.
export const sayRating = ({ count, spread, mine }) => {
  const left = FEWEST_FOR_SCORE - count;
  if (count === 0) return "Nobody has rated this yet. Set the first score.";
  if (left > 0) return mine && count === 1 ? `You're the first. ${left} more and its score shows.` : `${plural(count, "rating")} so far. ${left} more and its score shows.`;
  if (!mine) return "What would you give it?";
  const others = count - 1;
  const lower = Math.round((add(spread.slice(0, mine.stars - 1)) / others) * 100);
  const higher = Math.round((add(spread.slice(mine.stars)) / others) * 100);
  if (lower > 50) return `You liked it more than ${lower}% of people here.`;
  if (higher > 50) return `${higher}% of people here rated it higher than you.`;
  return "You're right in the middle of what people here think.";
};
