import assert from "node:assert/strict";
import test from "node:test";
import { albumInScale, songInScale } from "./inScale.js";

test("a song's day is compared with a normal song's year", () => {
  assert.match(songInScale(3820386, 0), /^That's 1,000 streams every 23 seconds\. 88%/);
  assert.match(songInScale(3820386, 1), /50 million in 14 days\./);
  assert.match(songInScale(500000, 0), /every 3 minutes/);
  assert.match(songInScale(90000000, 0), /every second\./);
});

test("a song too small for a line gets the other, or none", () => {
  assert.match(songInScale(400000, 1), /every 4 minutes/); // 50 million would take over 100 days
  assert.equal(songInScale(5000, 0), null);
});

test("an album uses its least played song, or its day", () => {
  const tracks = [{ streams: 900000 }, { streams: 41250 }];
  assert.match(albumInScale(tracks, undefined, 0), /least played song has 41,250\./);
  assert.match(albumInScale(tracks, undefined, 1), /least played/);
  assert.match(albumInScale(tracks, 14887745, 1), /every 6 seconds/);
  assert.match(albumInScale(undefined, 14887745, 0), /every 6 seconds/);
  assert.equal(albumInScale([{ streams: 900 }, { streams: 9000 }], undefined, 0), null);
  assert.equal(albumInScale(undefined, undefined, 0), null);
});
