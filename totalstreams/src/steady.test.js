import assert from "node:assert/strict";
import { test } from "node:test";
import { steady, steadyFetch } from "../scripts/steady.js";

// Answers with each status in turn, then keeps giving the last one. 0 is no answer at all.
const answering = (t, ...statuses) =>
  t.mock.method(globalThis, "fetch", async () => {
    const status = statuses.length > 1 ? statuses.shift() : statuses[0];
    if (status === 0) throw new Error("timed out");
    return new Response("", { status });
  }).mock;
const ask = (host, options) => steadyFetch(`https://${host}.test/`, { pause: 0, ...options });

test("tries again after a slow or busy answer", async (t) => {
  const asked = answering(t, 504, 0, 200);
  assert.equal((await ask("slow")).status, 200);
  assert.equal(asked.callCount(), 3);
});

test("takes other answers as they are, unless told they're worth another try", async (t) => {
  const asked = answering(t, 404);
  assert.equal((await ask("missing")).status, 404);
  assert.equal(asked.callCount(), 1);
  t.mock.restoreAll();
  answering(t, 401, 200);
  assert.equal((await ask("refused", { again: [401] })).status, 200);
});

test("gives up after three tries, and doesn't repeat when it may not", async (t) => {
  const asked = answering(t, 0);
  await assert.rejects(ask("down"), /timed out/);
  assert.equal(asked.callCount(), 3);
  await assert.rejects(ask("costly", { mayRepeat: () => false }));
  assert.equal(asked.callCount(), 4);
});

test("tries again when an answer stalls halfway", async (t) => {
  let asked = 0;
  t.mock.method(globalThis, "fetch", async () => {
    asked += 1;
    if (asked > 1) return new Response("whole");
    return new Response(new ReadableStream({ pull: (stream) => stream.error(new Error("stalled")) }));
  });
  assert.equal(await (await ask("stalls")).text(), "whole");
});

test("tries a lookup three times, then passes on what went wrong", async () => {
  let asked = 0;
  const lookUp = (worksOn) => async () => {
    asked += 1;
    if (asked < worksOn) throw new Error("timed out");
    return "found";
  };
  assert.equal(await steady(lookUp(3), { pause: 0 }), "found");
  asked = 0;
  await assert.rejects(steady(lookUp(9), { pause: 0 }), /timed out/);
  assert.equal(asked, 3);
});

test("stops repeating for a site that stays down", async (t) => {
  const asked = answering(t, 503);
  for (let i = 0; i < 40; i += 1) assert.equal((await ask("gone")).status, 503);
  assert.equal(asked.callCount(), 70); // 40, and 30 repeats
});
