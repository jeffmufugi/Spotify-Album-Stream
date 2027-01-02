import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { beatsTogether, salesOf } from "./albumSales.js";

test("the past year's biggest weeks, each album once", () => {
  const years = {
    2025: [["a", "Showgirl", "2025-10-18", 4000000, 7], ["b", "Late", "2026-01-03", 90000, 1]],
    2026: [["a", "Showgirl", "2026-01-10", 141000, 5], ["b", "Late (Deluxe)", "2026-02-07", 50000, 2], ["c", "Big", "2026-06-27", 485000, 6], ["d", "Uncounted", "2026-07-04", 0, 1]],
  };
  const now = Date.parse("2027-01-01");
  assert.deepEqual(salesOf(years, 9, now).map(({ name, units, weeks }) => [name, units, weeks]), [["Big", 485000, 6], ["Late", 90000, 3]]);
  assert.equal(salesOf(years, 1, now).length, 1);
});

test("a big week is held against two others together", () => {
  const albums = [641, 485, 295, 280, 124].map((units) => ({ units }));
  assert.deepEqual(beatsTogether(albums[0], albums).map(({ units }) => units), [485, 124]);
  assert.equal(beatsTogether(albums[2], albums), null);
});

test("the saved list fits its albums", async () => {
  const { albumSales } = JSON.parse(await readFile(new URL("./charts.json", import.meta.url), "utf8"));
  assert.ok(albumSales.length >= 10);
  albumSales.forEach(({ albumId, image, artist, name, units, weeks, date }, index) => {
    assert.match(albumId, /^\w{22}$/, name);
    assert.match(image, /^https:/, name);
    assert.ok(artist && name && weeks > 0 && Date.parse(date));
    assert.ok(index === 0 || albumSales[index - 1].units >= units);
  });
});
