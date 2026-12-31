import assert from "node:assert/strict";
import { test } from "node:test";
import { findDaily, readList } from "../api/_daily.js";

const row = (id, name, total, daily) => `<tr><td class="text"><div><a href="https://open.spotify.com/album/${id.padEnd(22, "0")}" target="_blank">${name}</a></div></td><td>${total}</td><td>${daily}</td></tr>`;
const list = readList(`<br>Last updated: 2026/12/30<br>
${row("a", "ICEMAN", "2,576,387,469", "4,551,013")}
${row("b", "NITROUS", "330,755,390", "6,406,543")}
${row("c", "NITROUS", "349,321,076", "6,713,650")}
${row("d", "Rock &amp; Roll", "900", "")}
${row("e", "FRESH", "170,401,832", "843,952")}`);
const find = (id, name, streams) => findDaily(list, { id: id.padEnd(22, "0"), name, streams })?.streams;

test("reads the day and every row", () => {
  assert.equal(list.updated, "2026-12-30");
  assert.equal(list.rows.length, 5);
});
test("finds an item by its ID, or the right edition by its name", () => {
  assert.equal(find("a", "ICEMAN", 1), 4551013);
  assert.equal(find("x", "NITROUS", 335839473), 6713650);
});
test("leaves out what isn't counted, or only close", () => {
  assert.equal(find("d", "Rock & Roll", 900), undefined);
  assert.equal(find("x", "FRESH (Deluxe)", 173211334), undefined);
  assert.equal(find("x", "GIRLJUNK MIXTAPE", 1), undefined);
});
