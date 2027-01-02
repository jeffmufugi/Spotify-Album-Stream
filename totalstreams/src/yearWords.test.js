import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { pickComebacks } from "../scripts/comebacks.mjs";
import { plainName, readYear } from "../scripts/years.js";
import { FIRST_YEAR, LAST_YEAR, comebackLine, pace, storyYear, yearLine } from "./yearWords.js";

const { years } = JSON.parse(await readFile(new URL("../public/years.json", import.meta.url), "utf8"));

test("every year has its songs, the most played today first", () => {
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
    const { first, songs } = years[year];
    assert.ok(first.name && first.artist, `${year}`);
    assert.equal(songs.length, 8, `${year}`);
    songs.forEach(({ id, image, place, daily }, index) => {
      assert.match(id, /^\w{22}$/);
      assert.match(image, /^https:/);
      assert.ok(place >= 1 && place <= 100 && daily > 0);
      assert.ok(index === 0 || songs[index - 1].daily >= daily);
    });
  }
  assert.ok(years[storyYear()]);
});

test("a year's sentence follows its numbers", () => {
  const first = { name: "Believe", artist: "Cher" };
  assert.equal(yearLine(1999, { first, songs: [{ name: "Iris", place: 94 }] }, 2026), "In 1999 the biggest song in the US was Believe by Cher. Iris was No. 94. 27 years on, it's one of the most played from that year.");
  assert.match(yearLine(2026, { first, songs: [{ name: "Iris", place: 4 }] }, 2026), /No\. 4\. It's one of the most played from that year\.$/);
  assert.match(yearLine(1999, { first, songs: [{ name: "Believe", place: 1 }] }, 2026), /It's still one of the most played from that year\.$/);
  assert.equal(pace(2_300_000), "27 times a second");
  assert.equal(pace(86400), "60 times a minute");
});

test("only old songs that are new to a chart come back", () => {
  const song = (name, days, more) => ({ id: name, name, artist: "A", artistId: "x", day: 9, days, ...more });
  const at = (...names) => Object.fromEntries(names.map((name) => [`x${plainName(name)}`, 1990]));
  const known = { ...at("Old", "Often", "Linger", "Both", "Santa Baby"), xyoung: 2020 };
  const us = { where: "in the US", date: "2026-12-30", songs: [song("Old - Remastered 2009", 5), song("Often", 900), song("Linger - Remastered 2026", 3), song("Both", 40), song("Santa Baby", 9), song("Young", 2), song("Unknown", 1)] };
  const uk = { where: "in the UK", date: "2026-12-30", songs: [song("Both", 2)] };
  const found = pickComebacks([us, uk], known);
  assert.deepEqual(found.map(({ name, where, days }) => [name, where, days]), [["Both", "in the UK", 2], ["Old", "in the US", 5]]);
  assert.equal(comebackLine(found[1]), "Old was a hit in 1990. 36 years later, it's on Spotify's daily top 200 in the US, where it has only ever spent 5 days.");
  assert.match(comebackLine({ ...found[0], days: 1 }), /its first day ever on Spotify's daily top 200 in the UK\.$/);
});

test("Wikipedia's table is read, with cells two songs share", () => {
  const rows = readYear('{|\n|-\n| 1 || "[[One (song)|One]]" || [[U2]]\n|-\n| 2\n| "Two"\n| rowspan="2" | Someone featuring Other\n|-\n| 3\n| "Three"\n|}');
  assert.deepEqual(rows.map(({ place, name }) => [place, name]), [[1, "One"], [2, "Two"], [3, "Three"]]);
});
