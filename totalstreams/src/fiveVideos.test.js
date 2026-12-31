import assert from "node:assert/strict";
import test from "node:test";
import { pickFive, shareOf, whyWatch, winnerOf } from "./fiveVideos.js";

const now = Date.parse("2026-12-31T20:00:00Z");
const why = (views, published) => whyWatch({ views, published }, now);

test("a reason from real numbers", () => {
  assert.equal(why(15971489, "2026-12-23T20:00:07Z"), "16 million views in 8 days.");
  assert.equal(why(540699, "2026-12-29T18:56:59Z"), "540,000 views in 2 days.");
  assert.equal(why(7277, "2026-12-31T17:00:06Z"), "Just out. You’re early.");
  assert.equal(why(2400000, "2026-12-31T05:00:00Z"), "2.4 million views on day one.");
  assert.equal(why(335130, "2026-12-30T09:00:00Z"), "340,000 views in a day.");
  assert.equal(why(15714, "2026-12-22T20:00:00Z"), "Only 16,000 views in 9 days. Hidden gem?");
});

test("five a day, each artist once, none they called before", () => {
  const video = (id, title, show = "COLORS") => ({ id, title, show });
  const list = [video("1", "SZA - Low"), video("2", "SZA - Saturn"), video("3", "Rema - Velvet"), video("4", "Live", "Tyla"), ...["A", "B", "C", "D"].map((name) => video(name, `${name} - Song`))];
  assert.deepEqual(pickFive(list, ["3"]).map(({ id }) => id), ["1", "4", "A", "B", "C"]);
  assert.deepEqual(pickFive(list.slice(0, 1), ["1"]), []);
});

test("no percentage or winner until enough people called it", () => {
  assert.equal(shareOf({ worth: 9, skip: 0 }), null);
  assert.equal(shareOf(undefined), null);
  assert.equal(shareOf(null), null); // No answer
  assert.equal(shareOf({ worth: 9, skip: 3 }), 75);
  const videos = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.equal(winnerOf(videos, { a: { worth: 2, skip: 0 }, b: { worth: 3, skip: 20 } }), null);
  assert.deepEqual(winnerOf(videos, { a: { worth: 6, skip: 6 }, b: { worth: 9, skip: 1 } }), { video: { id: "b" }, share: 90 });
});
