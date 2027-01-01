import assert from "node:assert/strict";
import { test } from "node:test";
import { readArticle } from "../api/_media.js";

const p = (inside) => `<p>${inside}</p>`;
const a = (url, text) => `<a href="${url}">${text}</a>`;

test("finds the application, not the announcement", () => {
  const { page } = readArticle(
    p(`${a("https://www.rocnation.com/news/x/", "Super Bowl LXI Halftime Show")} ${a("https://bck.lt/roles/x", "casting call at Backlit.com,")}`),
    "Jay-Z Seeks 2027 Super Bowl Halftime Cast"
  );
  assert.deepEqual(page, { url: "https://bck.lt/roles/x", label: "Apply", site: "bck.lt" });
});

test("prefers what the headline names over the shop", () => {
  const { page } = readArticle(p(`${a("https://a.com/shop", "merchandise")} ${a("https://a.com/", "digital archive")}`), "Solange Celebrates With Digital Archive");
  assert.equal(page.url, "https://a.com/");
});

test("leaves out menus, scripts, other publications and unsafe links", () => {
  const { page, videos } = readArticle(
    `${a("https://b.com/apply", "Apply")}<script>"https://www.youtube.com/watch?v=aaaaaaaaaaa"</script>` +
      p(`${a("https://variety.com/tickets", "tickets")} ${a("http://b.com/", "tickets")} ${a("javascript:alert(1)", "tickets")}`),
    "A tour"
  );
  assert.equal(page, null);
  assert.deepEqual(videos, []);
});

test("tells embedded videos from linked ones, and reads posts", () => {
  const found = readArticle(
    `<iframe data-src="https://www.youtube.com/embed/bbbbbbbbbbb?rel=1"></iframe>` +
      p(`${a("https://youtu.be/ccccccccccc", "x")} ${a("https://x.com/someone/status/12345678", "wrote")} ${a("https://www.instagram.com/reel/Dabcdef/", "posted")}`),
    "A story"
  );
  assert.deepEqual(found.embeds, ["bbbbbbbbbbb"]);
  assert.deepEqual(found.videos, ["ccccccccccc"]);
  assert.deepEqual(found.posts, ["x someone 12345678", "instagram reel Dabcdef"]);
});

test("finds an Instagram post The Guardian keeps in the page's data", () => {
  const html = `<gu-island props="{&quot;html&quot;:&quot;&lt;blockquote data-instgrm-permalink=\\&quot;https://www.instagram.com/reel/DhcpXU-Je_I/?utm_source=ig_embed\\&quot;&gt;&quot;}"></gu-island>`;
  assert.deepEqual(readArticle(html, "Frank Ocean’s first song in six years").posts, ["instagram reel DhcpXU-Je_I"]);
});
