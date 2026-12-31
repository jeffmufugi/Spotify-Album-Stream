import assert from "node:assert/strict";
import { test } from "node:test";
import { readList } from "../api/_daily.js";
import { matchSongs } from "../api/_freeAlbum.js";
import { findAlbum } from "../scripts/trending-albums.mjs";

const row = (id, name, total) => ({ id, name, total, daily: 1 });
const idsOf = (names, rows) => matchSongs(names.map((name) => ({ name })), rows).map(({ id }) => id);

test("songs match across the two services' spellings", () => {
  const rows = [row("a", "Drogas y Depresion", 5), row("b", "Instagram", 4), row("c", "u + me = <3", 3)];
  assert.deepEqual(idsOf(["Drogas y Depresión", "Instagram (feat. Blessd & Wisin)", "u + me = <3"], rows), ["a", "b", "c"]);
});

test("another version of a song keeps its own streams", () => {
  const rows = [row("live", "You Stole The Show - Revisited", 12), row("main", "You Stole The Show", 271)];
  assert.deepEqual(idsOf(["You Stole The Show", "You Stole The Show (Revisited)"], rows), ["main", "live"]);
});

test("the same name twice takes the most streamed, and unknown songs are left out", () => {
  assert.deepEqual(idsOf(["Pure", "Nowhere"], [row("small", "Pure", 1), row("big", "Pure", 9)]), ["big"]);
});

test("a title with < in it is read from the list", () => {
  const id = "6Hdc3IQeyCxG5d14uAcwQW";
  const html = `Last updated: 2026/12/30 <tr><td><a href="https://open.spotify.com/track/${id}" target="_blank">u + me = <3</a></td><td>1,200</td><td>30</td></tr>`;
  assert.deepEqual(readList(html), { updated: "2026-12-30", rows: [{ id, name: "u + me = <3", total: 1200, daily: 30 }] });
});

test("an album is ranked by its busiest edition, and not from an old list", () => {
  const rows = [{ id: "a", name: "petal", total: 9, daily: 2 }, { id: "b", name: "petal (Deluxe)", total: 5, daily: 7 }];
  const now = Date.parse("2026-12-31");
  assert.equal(findAlbum({ rows, updated: "2026-12-30" }, "petal", now).id, "b");
  assert.equal(findAlbum({ rows, updated: "2026-12-01" }, "petal", now), null);
  assert.equal(findAlbum({ rows, updated: "2026-12-30" }, "bloom", now), null);
});
