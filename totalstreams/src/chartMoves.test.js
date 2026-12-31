import assert from "node:assert/strict";
import { test } from "node:test";
import { inWords, keepBefore, movesOf } from "./chartMoves.js";

test("says how far each one moved, and which are new", () => {
  const moves = movesOf(["c", "a", "x", "d"], ["a", "b", "c", "d"]);
  assert.deepEqual([...moves], [["c", 2], ["a", -1], ["x", "new"]]);
  assert.deepEqual([...moves.values()].map(inWords), ["up 2", "down 1", "new"]);
});
test("says nothing without an earlier chart", () => {
  assert.equal(movesOf(["a"], undefined).size, 0);
  assert.equal(movesOf(["a"], []).size, 0);
});
test("compares with the last chart, or the one before it after an extra update", () => {
  const chart = { updated: "2026-12-29T03:00:00Z", trending: [{ albumId: "a" }], trendingSongs: [{ id: "s" }], before: null };
  const before = keepBefore(chart, "2027-01-01T09:00:00Z");
  assert.deepEqual(before, { updated: chart.updated, albums: ["a"], songs: ["s"] });
  const next = { updated: "2027-01-01T09:00:00Z", trending: [{ albumId: "b" }], trendingSongs: [], before };
  assert.equal(keepBefore(next, "2027-01-01T20:00:00Z"), before);
  assert.deepEqual(keepBefore(next, "2027-01-02T08:30:00Z").albums, ["b"]);
});
