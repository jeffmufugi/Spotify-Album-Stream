import assert from "node:assert/strict";
import test from "node:test";
import { albumInScale, songInScale } from "./inScale.js";

const kindOf = (line) => line.replace(/[\d,.]+%?|seconds|minutes|hours|days|months|years|thousand|million/g, "");

test("every song in a list gets a different comparison", () => {
  for (const day of [120000, 638000, 3820386, 14887745]) {
    for (const from of [0, 5]) {
      const lines = Array.from({ length: 10 }, (_, index) => songInScale(day, index, { hundredth: 100000, from }));
      assert.equal(new Set(lines.map(kindOf)).size, 10);
      assert.ok(lines.every((line) => !/NaN|undefined|Infinity/.test(line)));
    }
  }
});

test("the sums are right", () => {
  const line = (index) => songInScale(3820386, index, { hundredth: 1350567 });
  assert.match(line(0), /every 8 minutes\.$/); // 20,000 / 3,820,386 of a day
  assert.match(line(1), /50 million in 13 days\./);
  assert.match(line(2), /^99\.7% of all songs got less/);
  assert.match(line(3), /every 23 seconds\./);
  assert.match(line(4), /as many as 70,000 of them/);
  assert.match(line(5), /1,350,567\. This got 2\.8 times/);
  assert.match(line(6), /every 6 hours\./);
  assert.match(line(7), /gets 44 every second/);
  assert.match(line(8), /takes 9 months\./);
  assert.match(line(9), /10 million in 3 days\./);
});

test("a song too small has no line, and a missing number 100 uses the spare", () => {
  assert.equal(songInScale(5000, 0), null);
  assert.match(songInScale(3820386, 5), /100 million in 26 days/);
});

test("albums with and without a daily number each take their own turns", () => {
  const tracks = [{ streams: 250_000_000 }, { streams: 1_500_000 }, { streams: 41_250 }];
  const days = [undefined, 6e6, undefined, 14e6, undefined, undefined, undefined];
  const lines = days.map((_, index) => albumInScale(tracks, index, days));
  assert.equal(new Set(lines.map(kindOf)).size, days.length);
  assert.match(lines[0], /least played song has 41,250\./);
  assert.match(lines[2], /84 million streams each/);
  assert.match(lines[4], /2 of its 3 songs have over a million\. About 1 in 460/);
  assert.match(lines[5], /about 13,000 average songs/);
  assert.match(lines[6], /biggest song has 250,000,000\. Only about 5,000 of 253 million songs got 100 million/);
});

test("ten albums with daily numbers get ten comparisons", () => {
  const days = Array(10).fill(6e6);
  const lines = days.map((_, index) => albumInScale(undefined, index, days));
  assert.equal(new Set(lines.map((line) => line.replace(/ in .*? days/, ""))).size, 10);
});

test("an album that isn't in yet, or is too small, has no line", () => {
  assert.equal(albumInScale(undefined, 0, [undefined]), null);
  assert.equal(albumInScale([{ streams: 900 }, { streams: 9000 }], 0, [undefined]), null);
});
