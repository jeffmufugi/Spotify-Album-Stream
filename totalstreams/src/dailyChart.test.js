import assert from "node:assert/strict";
import { test } from "node:test";
import { readChart } from "./dailyChart.js";

const link = (kind, id, name) => `<a href="../${kind}/${id.padEnd(22, "0")}.html">${name}</a>`;
const row = (move, artist, song, streams, more = "") => `<tr><td class="np">1</td>
<td class="np">${move}</td>
<td class="text mp"><div>${link("artist", "a", artist)} - ${link("track", "t", song)}${more}</div></td>
<td>35</td>
<td>1</td><td class="np mini text">(x21)</td>
<td>${streams}</td>
<td>-8,536</td></tr>`;
const page = `Daily Chart - 2026/12/29<thead><tr><th>Pos</th></tr></thead>
${row("+2", "Tyler, The Creator", "St. Chroma &amp; Me", "3,820,386", ` (w/ ${link("artist", "b", "Daniel Caesar")})`)}
${row("=", "ROSÉ", "APT&#039;s", "20")}
${row("NEW", "A", "B", "10")}
${row("RE", "A", "C", "9")}`;

test("reads the day, every song and its guests", () => {
  const { date, songs } = readChart(page, 20);
  assert.equal(date, "2026-12-29");
  assert.equal(songs[0].name, "St. Chroma & Me");
  assert.deepEqual(songs[0].artists.map(({ name }) => name), ["Tyler, The Creator", "Daniel Caesar"]);
  assert.equal(songs[0].day, 3820386);
  assert.equal(songs[1].name, "APT's");
  assert.deepEqual(songs.map(({ move }) => move), [2, null, "new", "back"]);
});
test("keeps only as many as asked", () => assert.equal(readChart(page, 2).songs.length, 2));
test("reads the rows Kworb gives a class", () => {
  const marked = page.replace("<tr><td", '<tr class="d2"><td');
  assert.equal(readChart(marked, 20).songs.length, 4);
});
