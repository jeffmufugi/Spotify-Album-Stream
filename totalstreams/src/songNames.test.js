import assert from "node:assert/strict";
import test from "node:test";
import { guestsOf, shortName } from "./songNames.js";

test("a song's own name leaves out its guests and where it's from", () => {
  assert.equal(shortName("VOGUE (feat. Tame Impala & FKA twigs)"), "VOGUE");
  assert.equal(shortName('All The Stars (with SZA) - From "Black Panther: The Album"'), "All The Stars");
  assert.equal(shortName("Flower In A Hurricane [From GTAVI: Original Score]"), "Flower In A Hurricane");
  assert.equal(shortName("Song (feat. X) [Remix]"), "Song [Remix]");
  for (const name of ["Love Story (Taylor's Version)", "Die With A Smile", "From The Start", "Dancing (With You)", "u + me = <3"]) assert.equal(shortName(name), name);
});

test("guests are told apart, and bands stay whole", () => {
  assert.deepEqual(guestsOf("VOGUE (feat. Tame Impala & FKA twigs)"), ["Tame Impala", "FKA twigs"]);
  assert.deepEqual(guestsOf("Flower In A Hurricane (feat. Tame Impala, SZA, King Gizzard & the Lizard Wizard)"), ["Tame Impala", "SZA", "King Gizzard & the Lizard Wizard"]);
  assert.deepEqual(guestsOf("Song (feat. Tyler, The Creator)"), ["Tyler, The Creator"]);
  assert.deepEqual(guestsOf("LOYALTY. FEAT. RIHANNA."), ["RIHANNA."]);
  assert.deepEqual(guestsOf("All The Stars (with SZA)", "Kendrick Lamar & SZA"), []);
  assert.deepEqual(guestsOf("Die With A Smile"), []);
});
