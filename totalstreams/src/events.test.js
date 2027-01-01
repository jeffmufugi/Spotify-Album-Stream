import assert from "node:assert/strict";
import test from "node:test";
import { geohash, readEvents } from "../api/_events.js";
import { cityNear, FILTERS, firstFew, isAhead, mergeEvents, sayPrice, siteOf } from "./events.js";

const now = new Date(2027, 0, 1, 20, 0);
const listing = (more) => ({
  id: "1", name: "A Band", url: "http://ticketmaster.com/event/1", dates: { start: { localDate: "2027-01-05", localTime: "19:30:00" }, status: { code: "onsale" } },
  _embedded: { venues: [{ name: "Small Club", city: { name: "Washington" } }] }, ...more,
});
const read = (...events) => readEvents({ _embedded: { events } });

test("places become geohashes", () => {
  assert.equal(geohash({ lat: 57.64911, lon: 10.40744 }, 11), "u4pruydqqvj");
  assert.equal(geohash({ lat: 38.91, lon: -77.04 }, 4), "dqcj");
});

test("Ticketmaster's events are tidied", () => {
  assert.deepEqual(read(listing()), [{ id: "1", title: "A Band", url: "https://ticketmaster.com/event/1", at: "2027-01-05T19:30", venue: "Small Club", city: "Washington", kind: "show" }]);
  assert.equal(read(listing({ priceRanges: [{ min: 40, currency: "USD" }, { min: 25, currency: "USD" }] }))[0].price, 25);
  assert.equal(read(listing({ priceRanges: [{ min: 0, currency: "USD" }] }))[0].price, undefined);
  assert.deepEqual(readEvents({}), []);
});

test("parking, repeats, tests and canceled shows are left out", () => {
  const canceled = listing({ dates: { start: { localDate: "2027-01-05" }, status: { code: "canceled" } } });
  assert.equal(read(listing(), listing({ id: "2" }), listing({ name: "Parking: A Band" }), listing({ test: true }), canceled).length, 1);
});

test("only the closest known city is used", () => {
  assert.equal(cityNear({ lat: 39.0, lon: -77.1 }), "Washington DC");
  assert.equal(cityNear({ lat: 46.8, lon: -100.8 }), undefined);
  assert.equal(cityNear(null), undefined);
});

test("events go once they've been", () => {
  assert.equal(isAhead({ at: "2027-01-01T18:00" }, now), true);
  assert.equal(isAhead({ at: "2027-01-01T16:00" }, now), false);
  assert.equal(isAhead({ at: "2027-01-01T00:00" }, now), true);
  assert.equal(isAhead({ at: "2026-12-31T00:00" }, now), false);
});

test("picks join the list once and always make the first few", () => {
  const pick = { url: "x", at: "2027-02-01T20:00", isPick: true };
  const listed = [{ url: "a", at: "2027-01-02T20:00" }, { url: "x", at: "2027-02-01T20:00" }, { url: "b", at: "2027-01-03T20:00" }];
  const all = mergeEvents([pick], listed, now);
  assert.deepEqual(all.map(({ url }) => url), ["a", "b", "x"]);
  assert.deepEqual(firstFew(all, 2).map(({ url }) => url), ["a", "x"]);
});

test("filters, prices and sites", () => {
  assert.equal(FILTERS.Smaller({ venue: "Capital One Arena" }), false);
  assert.equal(FILTERS.Smaller({ venue: "Songbyrd" }), true);
  assert.equal(FILTERS["$30 or less"]({ price: undefined }), false);
  assert.equal(FILTERS["$30 or less"]({ price: 0 }), true);
  assert.equal(sayPrice({ price: 0 }), "Free");
  assert.equal(sayPrice({ price: 12.5 }), "from $12.50");
  assert.equal(siteOf("https://posh.vip/e/x"), "Posh");
  assert.equal(siteOf("https://notposh.vip/e/x"), "notposh.vip");
});
