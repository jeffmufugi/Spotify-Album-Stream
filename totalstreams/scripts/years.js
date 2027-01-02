// The parts of songs-of-years.mjs that only work with what they're given.
import { decode } from "../api/_daily.js";

// Wikipedia's markup as plain text: [[Page|Name]] is Name.
export const plain = (text) =>
  decode(text.replace(/<ref[^>]*\/>|<ref.*?<\/ref>|<!--.*?-->/gs, "").replace(/\{\{(?:sort\|[^|}]*\||sortname\|([^|}]*)\|([^|}]*)[^}]*)([^}]*)\}\}/gi, "$1 $2$3").replace(/\{\{[^}]*\}\}/g, "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/'{2,}/g, "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

// A name without its edition, guests, accents or punctuation, so two spellings of it match.
export const plainName = (text) =>
  text.normalize("NFKD").replace(/\(.*?\)|\[.*?\]/g, "").replace(/\s+-\s+.*$/, "").replace(/\b(feat|ft|featuring)\b.*$/i, "").toLowerCase().replace(/[\s,]+(pt|part)\.? *(\d|i+|one|two)\b.*$/, "").replace(/&/g, "and").replace(/[^\p{L}\p{N}]/gu, "");
const plainArtist = (text) => plainName(text.replace(/^the\s+/i, ""));

// Wikipedia's table of a year's hundred biggest songs in the US, from Billboard: [{ place, name, artist }].
export const readYear = (markup) => {
  const rows = [];
  let shared; // Two songs in a row by one artist can share a cell
  for (const row of markup.split(/^\|-/m)) {
    const cells = row.split(/\n\s*[|!]|\|\||!!/).map((cell) => plain(cell.replace(/^\s*(?:scope|style|rowspan|align|data-sort-value)=[^|[]*\|/i, "")));
    const title = cells.findIndex((cell) => /^["“]/.test(cell));
    if (title < 0) continue;
    const place = Number(cells[title - 1]?.match(/\d+/)?.[0]) || (rows.at(-1)?.place ?? 0) + 1;
    const artist = cells[title + 1] || shared;
    if (!artist) continue;
    shared = artist;
    rows.push({ place, name: cells[title].split(/["”]\s*\/\s*["“]/)[0].replace(/^["“]+|["”]+$/g, "").trim(), artist });
  }
  return rows.filter(({ place }) => place <= 100);
};

// Who to look up for "Santana featuring Rob Thomas" or "Simon & Garfunkel", likeliest first.
export const artistNames = (artist) => {
  const lead = artist.split(/\s+(?:featuring|feat\.?|ft\.?|with|starring)\s+/i)[0];
  return [...new Set([artist, lead, ...lead.split(/\s*(?:,|&|\band\b|\bx\b|\bvs\.?)\s*/i)])].map(plainArtist).filter(Boolean);
};

// Kworb's list of artists: { plain name: id }. The most played has a name when two share it.
export const readArtists = (html) => {
  const ids = new Map();
  for (const [, id, name] of html.matchAll(/artist\/(\w{22})_songs\.html">([^<]+)/g)) {
    const plain = plainArtist(decode(name));
    if (!ids.has(plain)) ids.set(plain, id);
  }
  return ids;
};

// The song's most played edition in its artist's list.
export const findSong = (rows, name) => {
  const plain = plainName(name);
  return rows.filter((row) => plainName(row.name.replace(/^\*\s*/, "")) === plain).sort((a, b) => b.daily - a.daily)[0];
};

// Most played in December only, so a day's streams say nothing about the rest of the year.
export const isSeasonal = (name) => /christmas|jingle bell|santa|rudolph|sleigh|let it snow|holly jolly|mistletoe/i.test(name);
