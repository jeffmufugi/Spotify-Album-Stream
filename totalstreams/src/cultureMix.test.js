import assert from "node:assert/strict";
import test, { after } from "node:test";

let mixStories;
const before = globalThis.document;
globalThis.document = { addEventListener() {}, querySelector: () => null };
const setLoop = globalThis.setInterval;
globalThis.setInterval = () => 0; // The clock in rotation.js would keep this running
({ mixStories } = await import("./cultureMix.js"));
after(() => {
  globalThis.document = before;
  globalThis.setInterval = setLoop;
});

const story = (id, more) => ({ id, url: `/${id}`, image: "/a.jpg", media: { post: { id } }, ...more });
const ids = (list) => list.map(({ id }) => id).join(" ");

test("news with something to open and new videos take turns", () => {
  const stories = [story("a"), story("sad", { isSerious: true }), story("plain", { media: null }), story("blind", { image: null }), story("b", { media: { video: { id: "v2" } } })];
  assert.equal(ids(mixStories(stories, [{ id: "v1" }, { id: "v2" }, { id: "v3" }], 0, [])), "a v1 b v3");
});

test("what they opened before goes last", () => {
  assert.equal(ids(mixStories([story("a"), story("b")], [{ id: "v1" }], 0, ["/a"])), "v1 b a");
});
