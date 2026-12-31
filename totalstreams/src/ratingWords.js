// What's said beside the stars. Ratings are out of ten halves.
const FEWEST_TO_COMPARE = 5;

const MEANINGS = ["Didn't like it", "A song or two", "Good, not great", "Keep coming back to it", "One of my favorites"];
export const meaningOf = (stars) => MEANINGS[Math.ceil(stars / 2) - 1];

const add = (numbers) => numbers.reduce((sum, n) => sum + n, 0);

// How many people have rated it.
export const sayCount = (count) => (count === 0 ? "Be the first to rate it" : `${count.toLocaleString("en-US")} ${count === 1 ? "rating" : "ratings"}`);

// Where the visitor's own rating stands among the others, once there are enough to compare with.
export const compare = ({ count, spread, mine }) => {
  if (!mine || count < FEWEST_TO_COMPARE) return null;
  const others = count - 1;
  const lower = Math.round((add(spread.slice(0, mine.stars - 1)) / others) * 100);
  const higher = Math.round((add(spread.slice(mine.stars)) / others) * 100);
  if (lower > 50) return `You liked it more than ${lower}% of people here.`;
  if (higher > 50) return `${higher}% of people here rated it higher than you.`;
  return "You're right in the middle of what people here think.";
};
