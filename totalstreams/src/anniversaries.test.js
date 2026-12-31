import assert from "node:assert/strict";
import test from "node:test";
import { pickAnniversaries, sayBirthday } from "./anniversaries.js";

const album = (year, name) => ({ year, name, artist: "Someone", apple: "1" });
const now = new Date(2026, 11, 31, 9);

test("today's leads, a round birthday before a more famous one, then the rest by date", () => {
  const picked = pickAnniversaries({ "12-31": [{ ...album(2003, "a"), fame: 30 }, { ...album(1996, "b"), fame: 25 }], "12-30": [album(1976, "c")] }, now);
  assert.deepEqual(picked.map(({ name }) => name), ["b", "c", "a"]);
  assert.equal(picked[0].years, 30);
});

test("without one today, it looks around, also into the next year", () => {
  const [lead] = pickAnniversaries({ "01-04": [album(1967, "The Doors")] }, now);
  assert.equal(lead.years, 60);
  assert.equal(lead.offset, 4);
  assert.deepEqual(pickAnniversaries({ "06-16": [album(1986, "x")] }, now), []);
});

test("around now, the more famous one leads", () => {
  const picked = pickAnniversaries({ "12-29": [{ ...album(1971, "America"), fame: 12 }], "01-04": [{ ...album(1967, "The Doors"), fame: 45 }] }, now);
  assert.equal(picked[0].name, "The Doors");
});

test("this year's albums have no anniversary yet", () => {
  assert.deepEqual(pickAnniversaries({ "12-31": [album(2026, "new")] }, now), []);
});

test("birthdays in words", () => {
  assert.equal(sayBirthday({ years: 30, offset: 0 }, now), "30 years old today");
  assert.equal(sayBirthday({ years: 1, offset: 0 }, now), "1 year old today");
  assert.equal(sayBirthday({ years: 6, offset: -1 }, now), "turned 6 yesterday");
  assert.equal(sayBirthday({ years: 60, offset: 4 }, now), "turns 60 on Monday");
});
