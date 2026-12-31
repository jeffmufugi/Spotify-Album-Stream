// How the trending charts moved since the chart before. charts.json keeps the order of that one as `before`.
const LEAST = 18 * 60 * 60 * 1000; // The charts are updated daily, not always at the same time
const idsOf = (list, id) => (list ?? []).map((item) => item[id]);

// For scripts/update-charts.mjs. An extra update soon after the last one still compares with the chart before both.
export const keepBefore = (previous, now) =>
  previous.before && Date.parse(now) - Date.parse(previous.updated) < LEAST
    ? previous.before
    : { updated: previous.updated, albums: idsOf(previous.trending, "albumId"), songs: idsOf(previous.trendingSongs, "id") };

// Each ID's move: how many places up (or down, below zero), or "new". Those that stayed are left out.
export const movesOf = (ids, before) => {
  const moves = new Map();
  if (!before?.length) return moves;
  ids.forEach((id, place) => {
    const last = before.indexOf(id);
    if (last !== place) moves.set(id, last < 0 ? "new" : last - place);
  });
  return moves;
};

export const inWords = (move) => (typeof move === "string" ? move : `${move > 0 ? "up" : "down"} ${Math.abs(move)}`);
