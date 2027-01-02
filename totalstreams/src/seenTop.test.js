import assert from "node:assert/strict";
import { test } from "node:test";
import { pickLists } from "../scripts/trending-albums.mjs";
import firstUnseen from "./firstUnseen.js";
import { GLOBAL_LINES, songLine, totalLine } from "./inScale.js";

test("each visit opens on the highest one not seen, and then the one seen longest ago", () => {
  assert.equal(firstUnseen(["a", "b", "c"], []), 0);
  assert.equal(firstUnseen(["a", "b", "c"], ["a", "c"]), 1);
  assert.equal(firstUnseen(["a", "b", "c"], ["c", "a", "b"]), 2);
});

test("the lists rank by the world, the US chart and what just came out", () => {
  const now = Date.parse("2027-01-02");
  const album = (albumId, usPlace, releaseDate) => ({ albumId, entry: { usPlace, releaseDate } });
  const ranked = [album("a", 5, "2026-03-01"), album("b", undefined, "2026-12-20"), album("c", 0, "2026-12-24")];
  assert.deepEqual(pickLists(ranked, now), { global: ["a", "b", "c"], us: ["c", "a"], new: ["b", "c"] });
});

test("places past ten get a line too, and never number one's", () => {
  for (let index = 1; index < 30; index += 1) {
    const line = songLine(GLOBAL_LINES, index, 2806405);
    assert.doesNotMatch(line, /NaN|undefined|Nothing on Spotify/);
    assert.doesNotMatch(totalLine(index, 5e7, Date.now() - 20 * 86400000), /NaN|undefined/);
  }
});
