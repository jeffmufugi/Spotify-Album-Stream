import assert from "node:assert/strict";
import { test } from "node:test";
import { freshTotal } from "../scripts/totals.mjs";

const row = (id, name, total) => ({ id, name, total });

test("a total comes from its own row, and never goes down", () => {
  assert.equal(freshTotal([row("x", "Boston", 900), row("a", "Boston", 120)], { id: "a", name: "Boston", streams: 100 }), 120);
  assert.equal(freshTotal([row("a", "Boston", 90)], { id: "a", name: "Boston", streams: 100 }), 100);
});

test("without its own row, only a close one with the same name counts", () => {
  const item = { id: "a", name: "Shallow", streams: 100 };
  assert.equal(freshTotal([row("b", "Shallow", 102)], item), 102);
  assert.equal(freshTotal([row("b", "Shallow", 300), row("c", "Shallow - Live", 101)], item), 100);
  assert.equal(freshTotal([], item), 100);
});
