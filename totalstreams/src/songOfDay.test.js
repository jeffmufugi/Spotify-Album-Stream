import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { pickSongs } from "./songOfDay.js";

const stories = JSON.parse(readFileSync(new URL("../public/songstories.json", import.meta.url)));
const list = ["a", "b", "c"];

test("a new song each day, then around again", () => {
  assert.deepEqual(pickSongs(list, 1, new Date(2026, 11, 31)), ["a"]);
  assert.deepEqual(pickSongs(list, 1, new Date(2027, 0, 1, 23, 59)), ["b"]);
  assert.deepEqual(pickSongs(list, 1, new Date(2027, 0, 3)), ["a"]);
});

test("the days before come after it, also around the start", () => {
  assert.deepEqual(pickSongs(list, 3, new Date(2027, 0, 1)), ["b", "a", "c"]);
  assert.deepEqual(pickSongs(list, 9, new Date(2026, 11, 30)), ["c", "b", "a"]);
});

test("every story has what the page needs, once", () => {
  assert.equal(new Set(stories.map(({ apple }) => apple)).size, stories.length);
  for (const { name, artist, year, theme, story, apple, source, hear } of stories) {
    assert.ok(name && artist && /^For /.test(theme), name);
    assert.ok(year > 1900 && /^\d+$/.test(apple), name);
    assert.ok(story.length > 100 && story.length < 480, `${name}: ${story.length}`);
    if (hear) assert.ok(hear.title && hear.show && /^https:\/\/podcasts\.apple\.com\/.*\?i=\d+/.test(hear.url), name);
    assert.match(source, /^https:\/\/en\.wikipedia\.org\/wiki\/./, name);
  }
});
