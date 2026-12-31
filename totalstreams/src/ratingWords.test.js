import assert from "node:assert/strict";
import { test } from "node:test";
import { compare, meaningOf, sayCount } from "./ratingWords.js";

const about = (say) => (spread, stars) => say({ count: spread.reduce((sum, n) => sum + n, 0), spread, mine: stars ? { stars } : null });

test("every half star means something", () => {
  assert.deepEqual([1, 2, 3, 9, 10].map(meaningOf), ["Didn't like it", "Didn't like it", "A song or two", "One of my favorites", "One of my favorites"]);
});

test("says how many people have rated it", () => {
  assert.deepEqual([0, 1, 4, 1284].map(sayCount), ["Be the first to rate it", "1 rating", "4 ratings", "1,284 ratings"]);
});

test("compares a rating with everyone else's, not with itself", () => {
  const say = about(compare);
  assert.equal(say([0, 0, 0, 0, 0, 0, 0, 5, 0, 0]), null);
  assert.equal(say([0, 0, 0, 0, 0, 0, 0, 2, 0, 0], 8), null);
  assert.equal(say([0, 0, 0, 0, 0, 4, 0, 0, 0, 1], 10), "You liked it more than 100% of people here.");
  assert.equal(say([0, 1, 0, 0, 1, 0, 0, 3, 0, 0], 2), "100% of people here rated it higher than you.");
  assert.equal(say([0, 0, 0, 0, 0, 2, 0, 6, 0, 2], 8), "You're right in the middle of what people here think.");
});
