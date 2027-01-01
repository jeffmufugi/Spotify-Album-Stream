// The parts of number-ones.mjs that only work with what they're given: Wikipedia's lists of what was No. 1 in a year.
import { keyOf as albumKey } from "../src/albumKey.js";
import { plain, plainName } from "./years.js";

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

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
