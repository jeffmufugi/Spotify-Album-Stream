// Lays covers out as one wall without gaps, the biggest first, each with an area as big as its number. They're kept as close to
// square as they can be, as covers are (a squarified treemap). In percent of the wall: [{ x, y, width, height }].
const worstOf = (row, sum, side) => Math.max(...row.map((area) => Math.max((side * side * area) / (sum * sum), (sum * sum) / (side * side * area))));

export const layOut = (values, aspect) => {
  const scale = aspect / values.reduce((sum, value) => sum + value, 0); // The wall is `aspect` wide and 1 tall
  const areas = values.map((value) => value * scale);
  const tiles = [];
  let [x, y, width, height] = [0, 0, aspect, 1];
  for (let at = 0; at < areas.length; ) {
    const side = Math.min(width, height);
    let row = [areas[at]];
    let sum = areas[at];
    while (at + row.length < areas.length) {
      const next = areas[at + row.length];
      if (worstOf([...row, next], sum + next, side) > worstOf(row, sum, side)) break;
      row = [...row, next];
      sum += next;
    }
    const depth = sum / side;
    let along = 0;
    for (const area of row) {
      const length = area / depth;
      tiles.push(width >= height ? { x, y: y + along, width: depth, height: length } : { x: x + along, y, width: length, height: depth });
      along += length;
    }
    if (width >= height) [x, width] = [x + depth, width - depth];
    else [y, height] = [y + depth, height - depth];
    at += row.length;
  }
  return tiles.map((tile) => ({ x: (tile.x / aspect) * 100, y: tile.y * 100, width: (tile.width / aspect) * 100, height: tile.height * 100 }));
};

// The shape between two that leaves the covers the squarest: { aspect, tiles, worst }.
export const bestWall = (values, from, to) => {
  let best = null;
  for (let aspect = from; aspect <= to; aspect += 0.01) {
    const tiles = layOut(values, aspect);
    const worst = Math.max(...tiles.map(({ width, height }) => Math.max((width * aspect) / height, height / (width * aspect))));
    if (!best || worst < best.worst) best = { aspect, tiles, worst };
  }
  return best;
};
