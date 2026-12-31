import assert from "node:assert/strict";
import { test } from "node:test";
import { loose } from "../api/_freeAlbum.js";
import { findRow, fitting, joinAlbums, named, readListeners } from "../api/_freeArtist.js";

const row = (id, name, total = 1) => ({ id, name, total, daily: 1 });
const apple = (collectionId, collectionName, releaseDate = "2020-01-01T00:00:00Z", trackCount = 12) => ({ collectionId, collectionName, releaseDate, trackCount, artworkUrl100: "https://a/b/100x100bb.jpg" });

test("guests and movies don't make a song another one, but versions do", () => {
  assert.equal(loose("LOYALTY. FEAT. RIHANNA."), loose("LOYALTY. (feat. Rihanna)"));
  assert.equal(loose('All The Stars (with SZA) - From "Black Panther: The Album"'), loose("All the Stars"));
  assert.notEqual(loose("Blinding Lights - Live"), loose("Blinding Lights"));
});

test("reads the artists with the most listeners", () => {
  const html = '<tr><td>1</td><td class="text"><div><a href="artist/1HY2Jd0NmPuamShAr6KMms_songs.html">Tom &amp; Co</a></div></td><td>96,500,268</td><td>5</td>';
  assert.deepEqual(readListeners(html), [["1HY2Jd0NmPuamShAr6KMms", "Tom & Co", 96500268]]);
});

test("an album is its own edition first, then the most streamed one", () => {
  const rows = [row("a", "Take Care", 5), row("b", "Take Care (Deluxe)", 9)];
  assert.equal(findRow(rows, "Take Care").id, "a");
  assert.equal(findRow(rows, "Take Care (Bonus Version)").id, "b");
  assert.equal(findRow(rows, "Views"), undefined);
});

test("albums on both services are joined, the newest first, with every edition", () => {
  const albums = joinAlbums([row("a", "SOUR"), row("b", "GUTS")], [apple(1, "SOUR"), apple(2, "SOUR (Video Version)"), apple(3, "GUTS", "2023-09-08T00:00:00Z"), apple(4, "drop dead - Single")]);
  assert.deepEqual(albums.map(({ id, apple: ids }) => [id, ids]), [["b", [3]], ["a", [1, 2]]]);
  assert.equal(albums[0].image, "https://a/b/600x600bb.jpg");
});

test("searches fit the closest artists first", () => {
  const artists = [["1", "Drake Bell"], ["2", "Drake"], ["3", "Beyoncé"], ["4", "Nick Drake"], ["5", "SZA"]];
  assert.deepEqual(fitting(artists, "drake").map(({ id }) => id), ["2", "1", "4"]);
  assert.deepEqual(fitting(artists, "beyonce").map(({ id }) => id), ["3"]);
  assert.deepEqual(fitting(artists, "sza sos").map(({ id }) => id), ["5"]);
});

test("a song after the artist's name comes from their own list, the very same name first", () => {
  const rows = [row("a", "Creep - Acoustic", 183), row("b", "Creep", 100), row("c", "Karma Police", 900)];
  assert.deepEqual(named(rows, "creep").map(({ id }) => id), ["b", "a"]);
});
