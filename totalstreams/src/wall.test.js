import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { bestWall, layOut } from "./wall.js";

test("every cover's area follows its number, and together they fill the wall", () => {
  const values = [641, 485, 463, 430, 389, 124];
  const tiles = layOut(values, 1.7);
  const total = values.reduce((sum, value) => sum + value, 0);
  tiles.forEach(({ x, y, width, height }, index) => {
    assert.ok(Math.abs((width * height) / 10000 - values[index] / total) < 1e-9);
    assert.ok(x > -1e-9 && y > -1e-9 && x + width < 100 + 1e-9 && y + height < 100 + 1e-9);
  });
  // None on top of another
  for (const [at, a] of tiles.entries()) for (const b of tiles.slice(at + 1)) assert.ok(a.x + a.width <= b.x + 1e-9 || b.x + b.width <= a.x + 1e-9 || a.y + a.height <= b.y + 1e-9 || b.y + b.height <= a.y + 1e-9);
});

test("today's albums make a wall of covers that are close to square", async () => {
  const { albumSales } = JSON.parse(await readFile(new URL("./charts.json", import.meta.url), "utf8"));
  const values = albumSales.map(({ units }) => units);
  assert.ok(bestWall(values, 1.6, 1.95).worst < 1.9);
  assert.ok(bestWall(values, 0.74, 0.92).worst < 1.9);
});
