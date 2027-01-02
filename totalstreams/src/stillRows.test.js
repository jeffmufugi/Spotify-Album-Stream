import assert from "node:assert/strict";
import test from "node:test";
import { toRows } from "./stillRows.js";

const [wide, tall, square, other] = [[300, 100], [100, 200], [100, 100], [120, 100]].map(([width, height]) => ({ width, height }));

test("the first has a row to itself, and the rest are pairs", () => {
  assert.deepEqual(toRows([]), []);
  assert.deepEqual(toRows([wide]), [[wide]]);
  assert.deepEqual(toRows([wide, tall, square]), [[wide], [tall, square]]);
  assert.deepEqual(toRows([wide, tall, square, other]), [[wide], [other], [tall, square]]);
});
