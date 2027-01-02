import assert from "node:assert/strict";
import test from "node:test";
import { nearest, restOf, wrap } from "./rulerMath.js";

test("past the ends it starts over", () => {
  assert.equal(wrap(20, 20), 0);
  assert.equal(wrap(-1, 20), 19);
  assert.equal(wrap(3.4, 20), 3);
});

test("it takes the short way round to one picked elsewhere", () => {
  assert.equal(nearest(0, 19, 20, true), -1);
  assert.equal(nearest(-1, 0, 20, true), 0);
  assert.equal(nearest(41, 2, 20, true), 42);
  assert.equal(nearest(5, 19, 20, false), 19);
});

test("a quick flick glides on, and stops at the ends when it doesn't loop", () => {
  assert.equal(restOf(5, 0, 20, true), 5);
  assert.ok(restOf(5, 0.02, 20, true) > 8);
  assert.equal(restOf(65, 0.1, 67, false), 66);
  assert.equal(restOf(1, -0.1, 67, false), 0);
});
