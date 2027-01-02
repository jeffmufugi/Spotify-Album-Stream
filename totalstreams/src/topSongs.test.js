import assert from "node:assert/strict";
import { test } from "node:test";
import { pickNew, readDate, readLook } from "../scripts/top-songs.mjs";
import { freshTotal } from "../scripts/totals.mjs";

const now = Date.parse("2027-01-02");
const song = (id, artistId, days = 10) => ({ id, artistId, days });

test("only songs from the past year, in the chart's order, two per artist", async () => {
  const dates = { a: "2026-12-01", b: "2026-11-01", c: "2026-10-01", d: "2020-01-01", e: "2026-02-01" };
  const songs = [song("a", "x"), song("b", "x"), song("c", "x"), song("d", "y"), song("e", "z"), song("old", "q", 900)];
  const asked = [];
  const found = await pickNew(songs, async ({ id }) => (asked.push(id), Date.parse(dates[id]) || null), now);
  assert.deepEqual(found.map(({ id }) => id), ["a", "b", "e"]);
  assert.ok(!asked.includes("old")); // Too long on the chart to be new
});

test("a song's date, album and cover are read from Spotify's pages", () => {
  assert.equal(readDate('{"releaseDate":{"isoString":"2026-06-12T00:00:00Z"}}'), Date.parse("2026-06-12"));
  assert.equal(readDate("<html>"), null);
  const html = '<meta property="og:image" content="https://i.scdn.co/image/ab67616d0000b2735cf2"/><meta name="music:album" content="https://open.spotify.com/album/3WZZF72ihlKPZBS4zSsNHl"/>';
  assert.deepEqual(readLook(html), { albumId: "3WZZF72ihlKPZBS4zSsNHl", image: "https://i.scdn.co/image/ab67616d00001e025cf2" });
});

test("a song without a total gets the one of the same song under another ID, but not of a remix", () => {
  const rows = [{ id: "r", name: "Hey - Remix", total: 900 }, { id: "s", name: "Hey (feat. Someone)", total: 500 }];
  assert.equal(freshTotal(rows, { id: "a", name: "Hey", day: 20 }), 500);
  assert.equal(freshTotal(rows, { id: "a", name: "Other", day: 20 }), 20);
  assert.equal(freshTotal(rows, { id: "a", name: "Hey", streams: 100, day: 20 }), 100);
});
