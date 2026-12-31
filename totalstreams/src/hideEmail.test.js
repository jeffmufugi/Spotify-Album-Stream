import assert from "node:assert/strict";
import { test } from "node:test";
import { hideEmail } from "./hideEmail.js";

test("only an email's first letter and its service show", () => {
  assert.equal(hideEmail("maya.jones@gmail.com"), "m•••@gmail.com");
  assert.equal(hideEmail("a@b.co"), "a•••@b.co"); // Never tells how long it is
  for (const odd of ["", null, undefined, "nobody", "@b.co"]) assert.equal(hideEmail(odd), "•••");
});
