import assert from "node:assert/strict";
import test from "node:test";
import { withEpisode } from "../api/_podcasts.js";

const episodes = [{ title: "Conway on Griselda’s Future", show: "A", url: "a" }, { title: "Post Malone - I Fall Apart", show: "B", minutes: 22, url: "b" }, { title: "Post Malone, again", show: "C", url: "c" }];

test("a story gets the newest episode that names its artist", () => {
  assert.deepEqual(withEpisode({ title: "x" }, episodes, ["post malone"]).episode, { title: "Post Malone - I Fall Apart", show: "B", minutes: 22, url: "b" });
  assert.equal(withEpisode({ title: "x" }, episodes, ["sza"]).episode, undefined);
  assert.equal(withEpisode({ title: "x" }, episodes, []).episode, undefined);
});

test("not when it's only mentioned further on", () => {
  const talk = [{ title: "Conway the Machine on Westside Gunn Beef, Dinner With JAY-Z", show: "A", url: "a" }];
  assert.equal(withEpisode({ title: "x" }, talk, ["jay-z"]).episode, undefined);
  assert.ok(withEpisode({ title: "x" }, talk, ["westside gunn"]).episode);
});

test("not when the name is also just a word, and not under sad news", () => {
  assert.equal(withEpisode({ title: "x" }, episodes, ["future"]).episode, undefined);
  assert.equal(withEpisode({ title: "x", isSerious: true }, episodes, ["post malone"]).episode, undefined);
});
