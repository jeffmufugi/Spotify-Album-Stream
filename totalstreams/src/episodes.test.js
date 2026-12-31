import assert from "node:assert/strict";
import { test } from "node:test";
import { likeness } from "../api/_episodes.js";

const like = (show, episode, video, days = 0) =>
  likeness(
    { show, title: episode, published: "2026-12-10T00:00:00Z" },
    { title: video, published: new Date(Date.parse("2026-12-10T00:00:00Z") + days * 86400000).toISOString() }
  ) > 0;

test("matches an episode with its full video", () => {
  assert.ok(like("The Joe Budden Podcast", 'Episode 992 | "The Miseducation of Nick Cannon"', "The Joe Budden Podcast Episode 992 | The Miseducation of Nick Cannon", 1));
  assert.ok(like("The Questlove Show", "John Legend", "John Legend | The Questlove Show", 1));
  assert.ok(like("Drink Champs", "Episode 527 w/ Monie Love", "Monie Love Tells All: Native Tongues & Hip-Hop History only on Drink Champs!", 1));
});

test("leaves out clips, reruns and old videos", () => {
  assert.ok(!like("Drink Champs", "Episode 530 w/ Cypress Hill", "Cypress Hill Says SNL Kept Warning Them..."));
  assert.ok(!like("The Joe Budden Podcast", 'Episode 993 | "No Place I Rather Be"', "Joe Budden Says Meek Mill Should NEVER Make Another Diss Record"));
  assert.ok(!like("Broken Record", "Revisiting: Serj Tankian", 'Serj Tankian on "Bounce" by System of a Down', 1));
  assert.ok(!like("The Questlove Show", "John Legend", "John Legend | The Questlove Show", 30));
});
