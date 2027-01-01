import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { beatenBy, hitsOf, kindOf, leadsFrom, openingHit, sayHit } from "./hits.js";

const { years } = JSON.parse(await readFile(new URL("../public/years.json", import.meta.url), "utf8"));
const song = (id, place, daily) => ({ id, name: id, artist: "A", place, daily });
const small = hitsOf({
  1999: { songs: [song("Iris", 94, 90), song("Believe", 1, 30), song("Smooth", 2, 20)] },
  2026: { songs: [song("New", 30, 99), song("Bar", 1, 70)] },
});
const get = (id) => small.hits.find((hit) => hit.id === id);

test("says what a hit did then and does now", () => {
  assert.deepEqual(sayHit(get("Iris")), ["Only No. 94 in 1999.", "Now it's played 3 times as much as that year's No. 1, “Believe”."]);
  assert.deepEqual(sayHit(get("Believe")), ["The biggest song of 1999.", "Now “Iris”, that year's No. 94, is played 3 times as much."]);
});

test("a hit is only kept with one it traded places with", () => {
  assert.equal(get("Iris").pair.name, "Believe");
  assert.equal(get("Believe").pair.name, "Iris");
  assert.equal(get("Smooth"), undefined);
  // The year after is the same run, if it was bigger then
  const two = hitsOf({ 2009: { songs: [song("Empire", 62, 9), song("Old", 3, 2)] }, 2010: { songs: [song("Empire", 31, 9), song("Top", 1, 3)] } });
  assert.deepEqual(two.hits.map(({ name, place, pair }) => [name, place, pair.name])[0], ["Empire", 31, "Top"]);
});

test("an old song is held against the biggest of the year, or else today's chart", () => {
  const current = [song("Top", 1, 85), song("Mid", 2, 25), song("Low", 3, 5)];
  assert.equal(beatenBy(get("Iris"), small, current).name, "Bar");
  assert.equal(beatenBy(get("Believe"), small, current).name, "Mid");
  assert.equal(beatenBy(get("New"), small, current), null);
});

test("every saved hit has its words, and leads on to two others", () => {
  const all = hitsOf(years);
  assert.ok(all.bar.daily > 0);
  for (const hit of all.hits) {
    assert.doesNotMatch(sayHit(hit).join(" "), /undefined|NaN|No\. 0|(than|as)\.$/, hit.name);
    assert.equal(hit.daily > hit.pair.daily, hit.place > hit.pair.place, hit.name); // Their covers trade sizes
    const leads = leadsFrom(hit, all, new Set());
    assert.equal(new Set([hit.id, ...leads.map(({ id }) => id)]).size, 3, hit.name);
    assert.ok(leads.every(({ year }) => all.last - year >= 10), hit.name);
  }
  for (let day = 0; day < 40; day++) assert.equal(kindOf(openingHit(all, day * 86400000)), "climbed");
});
