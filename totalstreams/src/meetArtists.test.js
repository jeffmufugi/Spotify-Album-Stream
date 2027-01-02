import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { pickSong, readListeners, starsPast } from "../scripts/new-artists.mjs";
import { alsoLiked, lineUp, nextFrom, pickFor, randomFrom } from "./meetArtists.js";

const guides = [
  { id: "big", listeners: 90, like: ["a", "b", "c"] },
  { id: "mid", listeners: 50, like: ["c", "d"] },
  { id: "low", listeners: 20, like: ["e", "b"] },
];
const about = (more) => ({ loved: new Set(), kept: new Set(), met: new Set(), ...more });

test("their own artists come first, then the ones close to them", () => {
  const stars = [
    { id: "big", near: ["x"], like: ["a", "b"] },
    { id: "kpop", near: ["twice"], like: ["a", "b"] },
    { id: "mine", near: [], like: ["a"] },
    { id: "few", near: [], like: ["a"] },
  ];
  for (const seed of [1, 2, 3, 4]) assert.deepEqual(lineUp(stars, ["mine", "twice"], randomFrom(seed)).map(({ id }) => id).slice(0, 2), ["mine", "kpop"]);
});

test("one step further out comes before the rest", () => {
  const stars = [
    { id: "other", near: ["x", "y", "z"], like: ["a", "b"] },
    { id: "bts", near: ["twice", "p", "q", "r"], like: ["a", "b"] },
    { id: "jennie", near: ["p", "q", "r"], like: ["a", "b"] },
  ];
  for (const seed of [1, 2, 3, 4]) assert.deepEqual(lineUp(stars, ["twice"], randomFrom(seed)).map(({ id }) => id), ["bts", "jennie", "other"]);
});

test("a shuffle brings in others, and keeps a few that fit", () => {
  const stars = Array.from({ length: 20 }, (_, index) => ({ id: `s${index}`, near: index < 2 ? ["twice"] : [`n${index}`], like: ["a"] }));
  const before = lineUp(stars, ["twice"], randomFrom(1)).slice(0, 8).map(({ id }) => id);
  const after = lineUp(stars, ["twice"], randomFrom(2), before).slice(0, 8).map(({ id }) => id);
  assert.deepEqual(after.filter((id) => before.includes(id)).sort(), ["s0", "s1"]);
  assert.equal(lineUp(stars, [], randomFrom(3), before).length, 20);
});

test("without any, it's a mix that a shuffle changes, and alike ones are kept apart", () => {
  const stars = ["a1", "a2", "b1", "b2"].map((id) => ({ id, near: [id[0]], like: ["x", "y"] }));
  const orders = [1, 2, 3, 4, 5, 6].map((seed) => lineUp(stars, [], randomFrom(seed)).map(({ id }) => id).join());
  assert.ok(new Set(orders).size > 1);
  assert.equal(orders[0], lineUp(stars, [], randomFrom(1)).map(({ id }) => id).join());
  for (const order of orders) assert.notEqual(order[0], order[3], order);
});

test("the closest one comes first, unless it fits their other artists better", () => {
  assert.equal(pickFor(guides[0], guides, about()), "a");
  assert.equal(pickFor(guides[0], guides, about({ loved: new Set(["mid"]) })), "c");
  assert.equal(pickFor(guides[0], guides, about({ met: new Set(["a"]), kept: new Set(["e"]) })), "b");
});

test("only the visitor's own artists are named with a smaller one", () => {
  assert.equal(alsoLiked("c", guides[0], guides, new Set(["big", "mid"])).id, "mid");
  assert.equal(alsoLiked("c", guides[0], guides, new Set(["big"])), null);
  assert.equal(alsoLiked("c", guides[0], guides, new Set(["mid"])), null);
  assert.equal(alsoLiked("a", guides[0], guides, new Set(["big", "mid"])), null);
});

test("when one big artist has nobody left, the next one does", () => {
  assert.deepEqual(nextFrom("big", guides, about({ met: new Set(["a", "b", "c"]) })), { guide: guides[1], id: "d" });
  assert.equal(nextFrom("big", guides, about({ met: new Set("abcde") })), null);
});

test("only someone new, with a recent song, is picked", () => {
  const now = Date.parse("2027-01-01");
  const track = (trackName, releaseDate, more) => ({ trackName, releaseDate, previewUrl: "p", primaryGenreName: "Pop", ...more });
  const row = (name, total, daily) => ({ id: name, name, total, daily });
  const rows = [row("Hit", 900, 5), row("Fresh", 100, 9), row("Newer", 50, 20)];
  const tracks = [track("Hit", "2022-01-01"), track("Fresh", "2025-06-01"), track("Newer", "2026-06-01")];
  assert.equal(pickSong(rows, tracks, now).name, "Newer");
  assert.equal(pickSong(rows, [track("Hit", "1980-01-01"), ...tracks], now), null); // A famous old band
  assert.equal(pickSong(rows, [track("Hit", "2022-01-01")], now), null); // Nothing recent
  assert.equal(pickSong(rows, tracks.map((one) => ({ ...one, primaryGenreName: "Soundtrack" })), now), null);
  assert.deepEqual(readListeners('<a href="artist/1uNFoZAHBGtllmzznpCI3s_songs.html">J</a></div></td><td>135,057</td>'), { "1uNFoZAHBGtllmzznpCI3s": 135057 });
});

test("a star is only named when they're further away", () => {
  const listeners = { star: 50e6, small: 5e6, huge: 90e6 };
  assert.deepEqual(starsPast("small", ["huge", "small", "star"], listeners), ["star"]);
  assert.deepEqual(starsPast("small", ["huge", "star", "small"], listeners), []);
});

test("everyone saved can be met and heard", async () => {
  const { least, guides, artists } = JSON.parse(await readFile(new URL("../public/newtoyou.json", import.meta.url), "utf8"));
  assert.ok(least > 1_000_000 && guides.length >= 10 && Object.keys(artists).length >= 50);
  for (const { id, name, image, like, near } of guides) {
    assert.ok(id && name && image.startsWith("https:") && like.length >= 1 && near.length > 0, name);
    assert.ok(like.every((other) => artists[other]), name);
  }
  for (const { name, image, song } of Object.values(artists)) assert.ok(image.startsWith("https:") && song.id && song.name && song.apple.preview, name);
});
