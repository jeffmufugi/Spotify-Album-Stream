import assert from "node:assert/strict";
import { test } from "node:test";
import { albumsOf, dayOf, rowsOf, withoutRepeats } from "../scripts/history.js";

const id = (letter) => letter.repeat(22);
const track = (letter, playcount) => ({ track: { uri: `spotify:track:${id(letter)}`, name: letter, playcount, artists: { items: [{ uri: `spotify:artist:${id("z")}`, profile: { name: "Someone" } }] } } });
const album = (...items) => ({ data: { album: { tracks: { items } } } });

test("follows each album once, trending ones first, up to the limit", () => {
  const charts = { trending: [{ albumId: "a" }], newReleases: [{ albumId: "b" }, { albumId: "a" }], trendingSongs: [{}], streamedAlbums: [{ albumId: "c" }], topAlbums: [{ albumId: "d" }] };
  assert.deepEqual(albumsOf(charts), ["a", "b", "c", "d"]);
  assert.deepEqual(albumsOf(charts, 2), ["a", "b"]);
});

test("a late start still counts for the day it was meant for", () => {
  assert.equal(dayOf(Date.parse("2027-01-01T23:30:00Z")), "2027-01-01");
  assert.equal(dayOf(Date.parse("2027-01-02T03:10:00Z")), "2027-01-01");
  assert.equal(dayOf(Date.parse("2027-01-02T23:30:00Z")), "2027-01-02");
});

test("leaves out songs without a count, and saves a song on two albums once", () => {
  const now = Date.parse("2027-01-01T23:30:00Z");
  const rows = rowsOf(id("x"), album(track("a", "1500"), track("b", "0"), track("c", undefined)), now);
  assert.deepEqual(rows, [{ song_id: id("a"), day: "2027-01-01", streams: 1500, album_id: id("x"), artist_id: id("z"), name: "a", artist: "Someone", checked: "2027-01-01T23:30:00.000Z" }]);
  assert.equal(withoutRepeats([...rows, ...rowsOf(id("y"), album(track("a", "1500")), now)]).length, 1);
  assert.deepEqual(rowsOf(id("x"), {}, now), []);
});
