import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { getCache } from "@vercel/functions";
import handler from "../api/[route].js";
import { takeFree, takeLookup } from "../api/_limits.js";
import { lookupsKey } from "../api/_spotify.js";

const DAY = 86400000;
let now = Date.parse("2027-01-10T12:00:00Z");
const from = (address) => ({ "x-real-ip": address });
const takeMany = async (times, headers) => {
  let taken = 0;
  for (let i = 0; i < times; i += 1) taken += await takeLookup(headers(i), now);
  return taken;
};
beforeEach(async () => {
  now += DAY; // Each test has a day of its own
  await getCache().delete(lookupsKey());
});

test("one visitor gets 40 an hour, and others still get theirs", async () => {
  await getCache().set(lookupsKey(), { left: 5000, limit: 10000 });
  assert.equal(await takeMany(60, () => from("1.1.1.1")), 40);
  assert.equal(await takeLookup(from("2.2.2.2"), now), true);
  now += DAY / 24;
  assert.equal(await takeLookup(from("1.1.1.1"), now), true);
});
test("visits at the same moment all count", async () => {
  await getCache().set(lookupsKey(), { left: 5000, limit: 10000 });
  await Promise.all(Array.from({ length: 30 }, () => takeLookup(from("3.3.3.3"), now)));
  assert.equal(await takeMany(60, () => from("3.3.3.3")), 10);
});
test("a day uses a tenth of the month at most, whoever asks", async () => {
  await getCache().set(lookupsKey(), { left: 400, limit: 500 });
  assert.equal(await takeMany(80, (i) => from(`4.4.4.${i}`)), 50);
});
test("leaves some for the weekly chart until the month starts over", async () => {
  await getCache().set(lookupsKey(), { left: 15, limit: 500, resets: now + DAY });
  assert.equal(await takeLookup(from("5.5.5.5"), now), false);
  await getCache().set(lookupsKey(), { left: 15, limit: 500, resets: now - 1 });
  assert.equal(await takeLookup(from("5.5.5.5"), now), true);
});

test("a new key starts fresh, whatever the old one had left", async (t) => {
  const old = process.env.RAPIDAPI_KEY;
  t.after(() => (old === undefined ? delete process.env.RAPIDAPI_KEY : (process.env.RAPIDAPI_KEY = old)));
  process.env.RAPIDAPI_KEY = "old";
  await getCache().set(lookupsKey(), { left: 0, limit: 500, resets: now + 30 * DAY });
  assert.equal(await takeLookup(from("9.9.9.9"), now), false);
  process.env.RAPIDAPI_KEY = "new";
  assert.equal(await takeLookup(from("9.9.9.9"), now), true);
});

test("free answers have a limit of their own", async () => {
  let taken = 0;
  for (let i = 0; i < 150; i += 1) taken += await takeFree(from("7.7.7.7"), now);
  assert.equal(taken, 120);
  assert.equal(await takeFree(from("8.8.8.8"), now), true);
  assert.equal(await takeLookup(from("7.7.7.7"), now), true);
});

test("past the limit it still gives saved answers, and tries the free lists for new ones without asking RapidAPI", async (t) => {
  let asked = 0;
  let free = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (!String(url).includes("rapidapi.com")) {
      free += 1;
      return new Response("", { status: 503 });
    }
    asked += 1;
    return new Response(JSON.stringify({ data: {} }), { headers: { "x-ratelimit-requests-limit": "10000", "x-ratelimit-requests-remaining": "9000" } });
  });
  process.env.RAPIDAPI_KEY = "test";
  const ask = async (q) => {
    const res = { headers: {}, setHeader: (name, value) => (res.headers[name] = value), status: (code) => ((res.code = code), res), json: () => res };
    return handler({ query: { route: "search", q }, headers: from("6.6.6.6") }, res);
  };
  for (let i = 0; i < 40; i += 1) assert.equal((await ask(`search ${i}`)).code, 200);
  const refused = await ask("one more");
  assert.equal(refused.code, 502);
  assert.equal(refused.headers["Cache-Control"], undefined);
  assert.ok(free > 0);
  for (let i = 0; i < 119; i += 1) await takeFree(from("6.6.6.6"));
  const stopped = await ask("and another");
  assert.equal(stopped.code, 429);
  assert.equal(stopped.headers["Cache-Control"], "no-store");
  assert.equal((await ask("search 3")).code, 200);
  assert.equal(asked, 40);
});
