import assert from "node:assert/strict";
import { test } from "node:test";
import { shortCount } from "./shortCount.js";
import { decadeOf, guessLine } from "./yearWords.js";

test("says how close a decade was", () => {
  assert.equal(decadeOf(1985), 1980);
  assert.equal(guessLine(1980, 1985), "You got it.");
  assert.equal(guessLine(1990, 1985), "Close. It's older than that.");
  assert.equal(guessLine(1980, 2006), "It's 2 decades newer than you said.");
});

test("shortens a count", () => {
  assert.equal(shortCount(5_710_000_000), "5.7B");
});
