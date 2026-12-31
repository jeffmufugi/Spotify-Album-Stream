import assert from "node:assert/strict";
import { test } from "node:test";
import { getCache } from "@vercel/functions";
import ownDaily, { compare } from "../api/_ownDaily.js";

const HOUR = 3600000;
const now = Date.parse("2026-12-31T12:00:00Z");
const base = { total: 1000, at: now - 24 * HOUR };

test("a day's streams are the difference between two checks", () => {
  assert.deepEqual(compare({ base }, 1500, now), { base: { total: 1500, at: now }, daily: { streams: 500, updated: "2026-12-31" } });
  assert.equal(compare({ base: { total: 1000, at: now - 72 * HOUR } }, 2500, now).daily.streams, 500);
});
test("says nothing on the first check, too soon, or without a change", () => {
  assert.equal(compare({}, 1000, now).daily, null);
  assert.deepEqual(compare({ base: { total: 1000, at: now - 5 * HOUR } }, 1200, now).base.total, 1000);
  assert.deepEqual(compare({ base }, 1000, now), { base, daily: null });
});

test("asks once a day at most, only on the live site, and leaves some lookups", async (t) => {
  let asked = 0;
  let plays = 1000;
  let left = 50;
  let works = true;
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => {
    asked += 1;
    const headers = { "x-ratelimit-requests-remaining": String(left), "x-ratelimit-requests-reset": "999999" };
    return new Response(JSON.stringify({ data: { album: { tracks: { items: [{ track: { playcount: String(plays) } }] } } } }), { status: works ? 200 : 500, headers });
  });
  process.env.RAPIDAPI_KEY = "test";
  const start = Date.now();
  delete process.env.VERCEL_ENV;
  assert.equal(await ownDaily("a", start), null);
  assert.equal(asked, 0);

  process.env.VERCEL_ENV = "production";
  assert.equal(await ownDaily("a", start), null);
  assert.equal(await ownDaily("a", start + 6 * HOUR), null);
  assert.equal(asked, 1);
  plays = 1700;
  assert.equal((await ownDaily("a", start + 24 * HOUR)).streams, 700);
  assert.equal((await ownDaily("a", start + 30 * HOUR)).streams, 700);
  assert.equal(asked, 2);

  works = false;
  assert.equal((await ownDaily("a", start + 48 * HOUR)).streams, 700);
  assert.equal((await ownDaily("a", start + 49 * HOUR)).streams, 700);
  assert.equal(asked, 3);

  works = true;
  left = 15;
  await ownDaily("a", start + 72 * HOUR);
  await ownDaily("a", start + 96 * HOUR);
  assert.equal(asked, 4);
  assert.equal((await getCache().get("lookups")).left, 15);
});
