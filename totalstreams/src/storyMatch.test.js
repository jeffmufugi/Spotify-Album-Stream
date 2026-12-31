import assert from "node:assert/strict";
import test from "node:test";
import { artistsIn, isRelease, isSure, mayName, pickMusic } from "./storyMatch.js";

const known = { a: ["Frank Ocean"], b: ["Doja Cat"], c: ["SZA"], d: ["Travis Scott"], e: ["Solange"], f: ["2 Chainz"] };
const story = (title, more) => ({ title, description: "", published: "2026-12-28T12:00:00Z", ...more });
const pick = (item, songs, releases) => pickMusic(item, { artists: artistsIn(item, known), songs, releases });

test("finds the artists in order, with the news function's own", () => {
  assert.deepEqual(artistsIn(story("SZA & Travis Scott Race"), known).map(({ id }) => id), ["c", "d"]);
  assert.deepEqual(artistsIn(story("Jaÿ-Z Seeks Cast", { about: ["jay-z"] }), known), [{ name: "Jaÿ-Z" }]);
});
test("finds artists from other lists, and ones a headline starts with", () => {
  assert.deepEqual(artistsIn(story("Meek Mill Releases DJ Akademiks Diss Track ‘AK47’"), known, ["Meek Mill"]), [{ name: "Meek Mill" }]);
  assert.deepEqual(artistsIn(story("Clipse Celebrates 10 Years of ‘Seat’"), known), [{ name: "Clipse" }]);
  assert.deepEqual(artistsIn(story("New York Governor Kathy Hochul Pardons 50 Cent"), known), []);
});
test("an album isn't enough when it's about a song", () => {
  const found = { release: { name: "SOS" } };
  assert.equal(isSure(story("SZA Drops ‘SOS’ Video"), found), false);
  assert.equal(isSure(story("SZA Drops ‘SOS’ Album"), found), true);
  assert.equal(isSure(story("SZA Drops ‘SOS’"), null), false);
});
test("a quoted song beats a quoted album when it's about a video", () => {
  const item = story("SZA & Travis Scott Race Aboard the ‘USS Solana’ in ‘SOS’ Era ‘Low’ Music Video: ‘End of the Year, End of an Era’");
  assert.equal(pick(item, [{ name: "Low" }, { name: "Era" }], [{ name: "SOS", type: "Album", at: "2022-12-09" }]).song.name, "Low");
});
test("a mixtape by its short name", () => {
  const tape = { name: "GIRLJUNK MIXTAPE", type: "Album", at: "2026-12-26" };
  assert.equal(pick(story("Doja Cat Releases Surprise Mixtape Girljunk"), [{ name: "gang" }], [tape]).release, tape);
  assert.equal(pick(story("Doja Cat Surprise Releases ‘Girljunk Mixtape,’ Collection of 20 Unreleased Songs"), [], [tape]).release, tape);
});
test("an unnamed release is only ever one from that week", () => {
  const item = story("Frank Ocean Drops First Song in Over Six Years");
  const old = { name: "Cayendo", type: "Single", at: "2020-04-03" };
  const mix = { name: "NYE 2027 (DJ Mix)", type: "Album", at: "2026-12-27" };
  assert.equal(pick(item, [{ name: "Nights" }], [old, mix]), null);
  assert.equal(pick(item, [], [old, { name: "New One", type: "Single", at: "2026-12-26" }]).release.name, "New One");
});
test("things people said and plain words aren't songs", () => {
  assert.equal(pick(story("Travis Scott Gives Back This Year"), [{ name: "This Year" }, { name: "Back" }], []), null);
  assert.equal(isRelease(story("2 Chainz Teases Two New Albums for 2027: ‘They’re Done’")), false);
  assert.equal(mayName(story("Lil Wayne to Get First Hollywood Walk of Fame Star of 2027")), false);
  assert.equal(mayName(story("Rapper Dies After ‘Low’ Shooting", { isSerious: true })), false);
});
