import assert from "node:assert/strict";
import test from "node:test";
import { isClose, nextMark, racesOf, sayMark, streamsNow } from "./milestones.js";

const counted = "2026-12-31T00:00:00Z";
const now = Date.parse(counted);
const daily = { a: { streams: 1e6, updated: "2026-12-30" }, b: { streams: 5e6, updated: "2026-12-30" }, old: { streams: 5e6, updated: "2026-12-01" } };

test("each song has a next mark", () => {
  assert.equal(nextMark(4e7), 1e8);
  assert.equal(nextMark(2.5e8), 5e8);
  assert.equal(nextMark(7e8), 1e9);
  assert.equal(nextMark(1e9), 2e9);
  assert.equal(sayMark(2.5e8), "250 million");
  assert.equal(sayMark(3e9), "3 billion");
});

test("only songs near their mark are close", () => {
  assert.equal(isClose({ streams: 9.9e8 }), true);
  assert.equal(isClose({ streams: 6e8 }), false);
  assert.equal(isClose({ streams: null }), false);
});

test("the soonest is first, without old, missing or far counts", () => {
  const songs = [{ id: "a", streams: 9.9e8 }, { id: "b", streams: 9.9e8 }, { id: "old", streams: 9.9e8 }, { id: "none", streams: 9.9e8 }, { id: "a", streams: 5e8 }];
  const races = racesOf(songs, daily, counted, 120, now);
  assert.deepEqual(races.map(({ id, days }) => [id, days]), [["b", 2], ["a", 10]]);
});

test("the count goes on, but never past the mark", () => {
  const race = { streams: 9.9e8, pace: 5e6, mark: 1e9 };
  assert.equal(streamsNow(race, counted, now + 432e5), 992500000);
  assert.equal(streamsNow(race, counted, now + 9 * 864e5), 1e9 - 1);
});
