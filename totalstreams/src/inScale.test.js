import assert from "node:assert/strict";
import test from "node:test";
import { ALBUM_FACTS, GLOBAL_FACTS, US_FACTS } from "./inScale.js";

const LISTS = [ALBUM_FACTS, GLOBAL_FACTS, US_FACTS];

test("every slide of every list has its own fact", () => {
  assert.deepEqual(LISTS.map((list) => list.length), [10, 10, 10]);
  assert.equal(new Set(LISTS.flat().map((fact) => fact(1e6))).size, 30);
});

test("facts fit in the lines kept for them, whatever the song gets", () => {
  for (const day of [120000, 638000, 3820386, 14887745]) {
    for (const line of LISTS.flat().map((fact) => fact(day))) {
      assert.ok(line.length <= 114, `${line.length}: ${line}`);
      assert.doesNotMatch(line, /NaN|undefined|Infinity/);
    }
  }
});

test("the sums are right", () => {
  assert.match(GLOBAL_FACTS[1](3820386), /in 6 hours\.$/);
  assert.match(GLOBAL_FACTS[2](3820386), /\$11,000 to \$19,000,/);
  assert.match(GLOBAL_FACTS[4](3820386), /take 9 months\.$/);
  assert.match(US_FACTS[0](892747), /takes 6 months\.$/);
  assert.match(US_FACTS[7](892747), /that's 5 years\.$/);
});
