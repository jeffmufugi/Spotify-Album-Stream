// The parts of chart-year.mjs that only work with what they're given: Wikipedia's lists of what Billboard's US charts did in a year.
import { keyOf as albumKey } from "../src/albumKey.js";
import { plain, plainName } from "./years.js";

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const SIZE = 5;

// Every table on a page, as rows of plain text. A cell that spans rows is in each of them.
export const readTables = (markup) =>
  [...markup.replace(/<ref[^>]*\/>|<ref.*?<\/ref>|<!--.*?-->/gs, "").replace(/\{\{dts\|([^}]*)\}\}/gi, "$1").matchAll(/^\{\|.*?\n\|\}/gms)].map(([table]) => {
    const spans = new Map();
    return table.split(/^\|-.*$/m).flatMap((row) => {
      const cells = row.split(/\n(?=\s*[|!])/).map((line) => line.trim()).filter((line) => /^[|!](?![+}])/.test(line)).flatMap((line) => line.slice(1).split(/\|\||!!/));
      if (cells.length === 0) return [];
      const found = [];
      for (let at = 0; cells.length > 0 || spans.has(at); at += 1) {
        let cell = spans.get(at);
        if (!cell) {
          const [, look = "", text] = cells.shift().match(/^((?:\s*[\w-]+\s*=\s*(?:"[^"|]*"?|[^\s|"]+))+\s*\|(?!\|))?(.*)$/s);
          cell = { text: plain(text).replace(/^["“]+|["”]+$/g, "").trim(), rows: Number(look.match(/rowspan\s*=\s*"?(\d+)/i)?.[1] ?? 1) };
        }
        found.push(cell.text);
        if (cell.rows > 1) spans.set(at, { ...cell, rows: cell.rows - 1 });
        else spans.delete(at);
      }
      return [found];
    });
  });

// The rows of the tables whose headings fit `columns`, as { [column]: text }.
const rowsOf = (markup, columns) =>
  readTables(markup).flatMap(([head, ...rows]) => {
    const places = Object.entries(columns).map(([name, pattern]) => [name, head.findIndex((text) => pattern.test(text))]);
    if (places.some(([, at]) => at < 0)) return [];
    return rows.filter((row) => row.length > 1).map((row) => Object.fromEntries(places.map(([name, at]) => [name, row[at] ?? ""])));
  });

const dateIn = (year, text) => {
  const [, month, day] = text.toLowerCase().match(/([a-z]+) (\d+)/) ?? [];
  const at = MONTHS.indexOf(month);
  return at < 0 ? null : `${year}-${String(at + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
};
const keyOf = ({ name, artist }) => albumKey({ name, artistId: plainName(artist) });

// Who was at No. 1 each week: [{ date, name, artist, units }]. Songs have no units. Until the end of 2014 they're sales.
export const readWeeks = (markup, year) =>
  readTables(markup).flatMap(([head, ...rows]) => {
    const [date, name, artist] = [/issue date/i, /^(album|song)$/i, /^artist/i].map((pattern) => head.findIndex((text) => pattern.test(text)));
    if (date < 0 || name < 0 || artist < 0) return [];
    const counts = head.flatMap((text, at) => (/units|sales/i.test(text) ? [at] : []));
    return rows.flatMap((row) => {
      const week = { date: dateIn(year, row[date] ?? ""), name: row[name], artist: row[artist], units: Math.max(0, ...counts.map((at) => Number(row[at]?.match(/\d[\d,]*\d/)?.[0].replaceAll(",", "")) || 0)) };
      return week.date && week.name && week.artist ? [week] : [];
    });
  });

// Each one once: { name, artist, units, weeks }, with the date and its units of the first of those weeks.
export const countWeeks = (weeks) => {
  const found = new Map();
  for (const { date, name, artist, units } of weeks) {
    const known = found.get(keyOf({ name, artist }));
    if (known) known.weeks += 1;
    else found.set(keyOf({ name, artist }), { date, name, artist, units, weeks: 1 });
  }
  return [...found.values()];
};

// How many songs each artist had in the top ten, which ones, and how many of those came in the same week.
export const readTopTens = (markup) => {
  const songs = rowsOf(markup, { date: /entry ?date/i, name: /^single/i, artist: /^artist/i });
  return rowsOf(markup, { artist: /^artist/i, count: /number/i }).map(({ artist, count }) => {
    const theirs = songs.filter((song) => plainName(song.artist.split(/ (?:and|featuring|with) |, /)[0]) === plainName(artist));
    const weeks = new Map();
    for (const { date } of theirs) weeks.set(date, (weeks.get(date) ?? 0) + 1);
    return { artist, count: Number(count) || 0, atOnce: Math.max(0, ...weeks.values()), songs: theirs.map(({ name }) => name) };
  });
};

// The best five by `by`, or nothing when the first isn't ahead of the second: then there's no one answer.
export const topFive = (list, by) => {
  const sorted = list.filter((item) => item[by] > 0).sort((a, b) => b[by] - a[by]).slice(0, SIZE);
  return sorted.length === SIZE && sorted[0][by] > sorted[1][by] ? sorted : [];
};

// An album counts as new when it came out at most this long before the date of its first chart.
const DAY = 24 * 60 * 60 * 1000;
export const isDebut = ({ date, released }) => !released || Math.abs(Date.parse(date) - Date.parse(released)) < 24 * DAY;

// The No. 1 albums that weren't there the year before, the biggest first. Some are still older, so the best few are looked up.
export const newAlbums = (albums, before) => {
  const earlier = new Set(before.map(keyOf));
  return countWeeks(albums).filter((album) => album.units > 0 && !earlier.has(keyOf(album))).sort((a, b) => b.units - a.units);
};
