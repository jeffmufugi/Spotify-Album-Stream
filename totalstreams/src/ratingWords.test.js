import assert from "node:assert/strict";
import { test } from "node:test";
import { meaningOf, sayRating } from "./ratingWords.js";

const say = (spread, stars) => sayRating({ count: spread.reduce((sum, n) => sum + n, 0), spread, mine: stars ? { stars } : null });

test("every half star means something", () => {
  assert.deepEqual([1, 2, 3, 9, 10].map(meaningOf), ["Didn't like it", "Didn't like it", "A song or two", "One of my favorites", "One of my favorites"]);
});

test("says how many ratings are left before the score shows", () => {
  assert.match(say([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), /^Nobody has rated this yet/);
  assert.equal(say([0, 0, 0, 0, 0, 0, 0, 1, 0, 0], 8), "You're the first. 4 more and its score shows.");
  assert.equal(say([0, 0, 0, 0, 0, 0, 0, 1, 0, 0]), "1 rating so far. 4 more and its score shows.");
  assert.equal(say([0, 0, 0, 0, 0, 0, 1, 2, 1, 0], 8), "4 ratings so far. 1 more and its score shows.");
});

test("compares a rating with everyone else's, not with itself", () => {
  assert.equal(say([0, 0, 0, 0, 0, 0, 0, 5, 0, 0]), "What would you give it?");
  assert.equal(say([0, 0, 0, 0, 0, 4, 0, 0, 0, 1], 10), "You liked it more than 100% of people here.");
  assert.equal(say([0, 1, 0, 0, 1, 0, 0, 3, 0, 0], 2), "100% of people here rated it higher than you.");
  assert.equal(say([0, 0, 0, 0, 0, 2, 0, 6, 0, 2], 8), "You're right in the middle of what people here think.");
});
