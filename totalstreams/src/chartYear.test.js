import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { countWeeks, isDebut, newAlbums, readTables, readTopTens, readWeeks, topFive } from "../scripts/chartYear.js";
import { findNumberOne, sayNumberOne } from "./numberOnes.js";
import { questionsOf, sayFact, sayGuess } from "./yearFacts.js";

const ALBUMS = `{| class="wikitable"
|+Key
|style="background-color:#FFFFBB"|{{dagger}}
|Indicates the best
|}
{| class="wikitable sortable"
! scope="col" | Issue date
! scope="col" | Album
! scope="col" | Artist(s)
! scope="col" | Units
! scope="col" | {{abbr|Ref.|Reference(s)}}
|-
! scope="row" | {{dts|May 23}}
| ''[[1989 (Taylor Swift album)|1989]]''
| [[Taylor Swift]]
| 90,500
| <ref>{{cite web|title=One || two}}</ref>
|-
! scope="row" | {{dts|May 30}}
| rowspan="2" style="background-color:#FFFFBB| ''[[Iceman (album)|Iceman]]'' {{dagger}}
| rowspan="2"| [[Drake (musician)|Drake]]
| 463,000
| <ref name="a"/>
|-
! scope="row" | {{dts|June 6}}
| 201,000<!-- not final -->
| <ref name="b"/>
|-
! scope="row" | {{dts|June 13}}
| ''[[1989 (Taylor's Version)]]''
| Taylor Swift
| 98,000
|
|}`;

test("a cell that spans rows is in each of them", () => {
  const [, [head, ...rows]] = readTables(ALBUMS);
  assert.deepEqual(head.slice(0, 4), ["Issue date", "Album", "Artist(s)", "Units"]);
  assert.deepEqual(rows.map((row) => row[1]), ["1989", "Iceman", "Iceman", "1989 (Taylor's Version)"]);
});

test("No. 1 weeks are counted for each album, and a new recording is its own", () => {
  const weeks = readWeeks(ALBUMS, 2026);
  assert.deepEqual(weeks[1], { date: "2026-05-30", name: "Iceman", artist: "Drake", units: 463000 });
  assert.deepEqual(countWeeks(weeks).map(({ name, units, weeks }) => [name, units, weeks]), [["1989", 90500, 1], ["Iceman", 463000, 2], ["1989 (Taylor's Version)", 98000, 1]]);
  assert.deepEqual(newAlbums(weeks, [{ name: "1989 (Deluxe)", artist: "Taylor Swift" }]).map(({ name }) => name), ["Iceman", "1989 (Taylor's Version)"]);
});

test("a reissue isn't a debut", () => {
  assert.ok(isDebut({ date: "2026-05-30", released: "2026-05-15" }));
  assert.ok(!isDebut({ date: "2026-11-07", released: "2006-10-23" }));
});

test("top tens are counted for each artist, with the most in one week", () => {
  const markup = `{|
! Entry date
! Single
! Artist(s)
! Peak
|-
| rowspan="2" | May 30
| "[[One]]"
| [[Drake (musician)|Drake]]
| 1
|-
| "Two"
| Drake featuring [[Future (rapper)|Future]]
| 4
|-
| June 6
| "Three"
| Drake
| 9
|}
{|
! Artist
! Numbers of songs
|-
! scope="row"| [[Drake (musician)|Drake]]
| 3
|}`;
  assert.deepEqual(readTopTens(markup), [{ artist: "Drake", count: 3, atOnce: 2, songs: ["One", "Two", "Three"] }]);
});

test("a question needs five, with one clear answer", () => {
  const five = (...counts) => counts.map((count) => ({ count }));
  assert.equal(topFive(five(1, 9, 3, 3, 2, 1), "count")[0].count, 9);
  assert.deepEqual(topFive(five(9, 9, 3, 2, 1), "count"), []);
  assert.deepEqual(topFive(five(9, 3, 2), "count"), []);
});

test("facts read well", () => {
  const list = [{ artist: "Drake", count: 10, atOnce: 9 }, { artist: "A", count: 7 }, { artist: "B", count: 5 }, { artist: "C", count: 4 }, { artist: "D", count: 3 }];
  const [question] = questionsOf({ facts: { topTens: list, debuts: [] } });
  assert.equal(sayFact(question, list[0], 2026), "Drake had 10 songs in the US top 10 in 2026. 9 of them got there in the same week.");
  assert.deepEqual([0, 1, 4].map((at) => sayGuess(question, list[at])), ["You got it.", "Close. It was Drake.", "No, it was Drake."]);
  assert.deepEqual(questionsOf(undefined), []);
});

test("the saved facts can be asked", async () => {
  const { chartYear } = JSON.parse(await readFile(new URL("./charts.json", import.meta.url), "utf8"));
  for (const { list, by, key } of questionsOf(chartYear)) {
    assert.ok(list[0][by] > list[1][by], key);
    for (const { image, artistId } of list) assert.ok(/^https:/.test(image) && /^\w{22}$/.test(artistId), key);
  }
});

test("an album's line adds up its years, and only counts a first week at No. 1", async () => {
  const years = JSON.parse(await readFile(new URL("../public/numberones.json", import.meta.url), "utf8"));
  const say = (album) => {
    const found = findNumberOne(years, album);
    return found && sayNumberOne(found);
  };
  const [drake, taylor] = ["3TVXtAsR1Inumwj472S9r4", "06HL4z0CvFAxyc27GXpf02"];
  assert.equal(say({ name: "VIEWS", artistId: drake, date: "2016-05-06" }), "1M in its first US week · 13 weeks at No. 1");
  assert.equal(say({ name: "1989 (Deluxe)", artistId: taylor, date: "2014-10-27T00:00:00Z" }), "1.3M in its first US week · 11 weeks at No. 1");
  assert.equal(say({ name: "1989 (Taylor's Version)", artistId: taylor, date: "2023-10-27" }), "1.7M in its first US week · 6 weeks at No. 1");
  assert.equal(say({ name: "VIEWS (Deluxe)", artistId: drake, date: "2017-01-01" }), "13 weeks at No. 1 in the US");
  assert.equal(say({ name: "VIEWS", artistId: drake, date: "1996-05-06" }), null);
  assert.equal(say({ name: "Nope", artistId: drake, date: "2016-05-06" }), null);
  assert.equal(say({ name: "VIEWS", artistId: drake }), null);
});
