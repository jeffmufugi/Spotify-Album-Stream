import assert from "node:assert/strict";
import test from "node:test";
import { ALBUM_LINES, GLOBAL_LINES, US_LINES, albumLine } from "./inScale.js";

const DAY = 24 * 60 * 60 * 1000;
const songs = (...streams) => streams.map((count) => ({ streams: count, ms: 180000 }));
const daysAgo = (days) => Date.now() - days * DAY;

// How many lines a text takes in a column so many letters wide
const linesIn = (text, width) => {
  let [count, used] = [1, -1];
  for (const { length } of text.split(" ")) {
    if (used + 1 + length > width) [count, used] = [count + 1, length];
    else used += 1 + length;
  }
  return count;
};

const check = (line) => {
  assert.doesNotMatch(line, /NaN|undefined|Infinity|null/);
  assert.ok(linesIn(line, 58) <= 2, `too long: ${line}`);
  assert.ok(linesIn(line, 43) <= 3, `too long for a phone: ${line}`);
};

test("every line comes from the song's number, and fits", () => {
  for (const line of [...GLOBAL_LINES, ...US_LINES]) {
    const lines = [310000, 1240000, 2806405, 3820386, 14887745].map(line);
    lines.forEach(check);
    assert.ok(new Set(lines).size >= 3, lines[0]); // Some round to the same
  }
});

test("every line comes from the album's numbers, and fits", () => {
  const examples = [
    [songs(844655, 563902, 410000, 300000, 201044), 8],
    [songs(118809888, 5922088, 306867, 4000000, 3000000, 2000000), 22],
    [songs(...Array(27).fill(740000)), 36],
    [songs(...Array(13).fill(333689327)), 197],
  ];
  ALBUM_LINES.forEach((_, index) => {
    const lines = examples.map(([tracks, days]) => albumLine(index, tracks, daysAgo(days)));
    lines.forEach(check);
    assert.ok(new Set(lines).size >= 3, lines[0]); // Some round to the same
  });
});

test("the sums for songs are right", () => {
  const world = (index) => GLOBAL_LINES[index](2806405);
  assert.match(world(0), /32 plays every second/);
  assert.match(world(1), /about 550,000 got a million in 2025\. This one got there in 9 hours\.$/);
  assert.match(world(2), /at least 974 days in just one/);
  assert.match(world(3), /about 1,500 made \$1 million in 2025\. .* in 89 days\.$/);
  assert.match(world(4), /1 billion plays\. Of 253 million songs, just 29 got a billion/);
  assert.match(world(5), /in 4 days\.$/);
  assert.match(world(6), /every 3 hours\.$/);
  assert.match(world(7), /26 plays each/);
  assert.match(world(8), /about 160 while/);
  assert.match(world(9), /about 16 hours\.$/);
  const us = (index) => US_LINES[index](892747);
  assert.match(us(0), /6,000 copies in a day, .* 6 months\.$/);
  assert.match(us(1), /1 in every 4,300 /);
  assert.match(us(2), /7 plays for every one of them/);
  assert.match(us(3), /9 times for every beat/);
  assert.match(us(4), /\$880,000\. .*\$2,700 to \$4,500\.$/);
  assert.match(us(6), /there in 28 days\.$/);
  assert.match(us(8), /up to 890 albums/);
  assert.match(us(9), /another 1,900 times/);
});

test("the sums for albums are right", () => {
  const tracks = songs(40e6, 30e6, 20e6, 5e6, 5e6);
  const line = (index) => albumLine(index, tracks, daysAgo(100));
  assert.match(line(0), /the 100 days it's been out, you'd need 42,000 plays an hour/);
  assert.match(line(1), /100 million plays is 570 years of music\. .* about 150\.$/);
  assert.match(line(2), /from 2 of its 5 songs/);
  assert.match(line(3), /67,000 times/);
  assert.match(line(4), /has 40 million plays\. .* about 71,000 got 10 million/);
  assert.match(line(5), /1 in every 82 people/);
  assert.match(line(6), /least played song has 5 million plays\. .* about 550,000 got a million/);
  assert.match(line(7), /about 40 times that\.$/);
  assert.match(line(8), /\$300,000 to \$500,000/);
  assert.match(line(9), /20 million plays a song\. .* 1,000 years/);
});

test("a single gets the spare where songs can't be compared, and a tiny album has none", () => {
  assert.match(albumLine(6, songs(4e6), daysAgo(9)), /take 200 of them/);
  assert.equal(albumLine(0, songs(900, 9000), daysAgo(9)), null);
});
