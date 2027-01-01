import assert from "node:assert/strict";
import { test } from "node:test";
import { SIZE, inOrder, orderLine, pickFive } from "./chartOrder.js";
import { decadeOf, guessLine } from "./yearWords.js";

const list = Array.from({ length: 20 }, (_, i) => ({ id: i, name: `Song ${i}`, streams: 1e9 * (1 + i * 0.02) }));

test("five different ones, none too close to call", () => {
  for (let time = 0; time < 200; time += 1) {
    const five = pickFive(list);
    assert.equal(new Set(five).size, SIZE);
    const real = inOrder(five);
    real.slice(1).forEach((item, index) => assert.ok(real[index].streams / item.streams >= 1.03));
  }
});

test("says how many are in place, and how far apart they are", () => {
  const five = [5, 4, 3, 2, 1].map((n) => ({ name: `No. ${n}`, streams: n * 1e9 }));
  assert.deepEqual(orderLine(five), { right: 5, line: "All five. You know your charts.", fact: "No. 5 has 5 times as many streams as No. 1." });
  assert.equal(orderLine([five[1], five[0], ...five.slice(2)]).right, 3);
  assert.equal(orderLine([...five.slice(1), five[0]]).right, 0);
});

test("says how close a decade was", () => {
  assert.equal(decadeOf(1985), 1980);
  assert.equal(guessLine(1980, 1985), "You got it.");
  assert.equal(guessLine(1990, 1985), "Close. It's older than that.");
  assert.equal(guessLine(1980, 2006), "It's 2 decades newer than you said.");
});
