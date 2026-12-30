// Lays out covers (r, square) and videos (v, 16:9) in rows that each fill the width at about one height.
// The first ones take turns, and the others are for when one kind runs out.
const LAYOUTS = {
  wide: { turns: ["rvrr", "vrv", "rrrv"], spare: ["rrrrr", "vvv"], rows: 3 },
  middle: { turns: ["vr", "rrr", "rv"], spare: ["vv"], rows: 4 },
  small: { turns: ["rr", "v"], spare: [], rows: 6 },
};
export const SHAPES = { r: 1, v: 16 / 9 };
export const rowsAtFirst = (size) => LAYOUTS[size].rows;
export const emptyRows = (size) => LAYOUTS[size].turns.map((row) => [...row]);

const count = (row, kind) => row.split(kind).length - 1;

export default function feedRows(releases, videos, size) {
  const { turns, spare } = LAYOUTS[size];
  const left = { r: [...releases], v: [...videos] };
  const rows = [];
  while (left.r.length + left.v.length > 0) {
    const turn = rows.length % turns.length;
    const fits = [...turns.slice(turn), ...turns.slice(0, turn), ...spare].find((row) => count(row, "r") <= left.r.length && count(row, "v") <= left.v.length);
    if (!fits) break;
    rows.push([...fits].map((kind) => left[kind].shift()));
  }
  // Too few to fill a row are only worth showing when they're all there is.
  return rows.length > 0 ? rows : [[...left.r, ...left.v]].filter(({ length }) => length > 0);
}
