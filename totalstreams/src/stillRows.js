const SLIMMEST = 0.75; // Very tall ones lose some of the bottom

// Photos ({ width, height }) as rows of a spread: the first on its own, then pairs. When that leaves one over, the widest of them gets a row to itself.
export const shapeOf = ({ width, height }) => Math.max(SLIMMEST, width / Math.max(1, height));
export const toRows = ([first, ...rest]) => {
  if (!first) return [];
  const rows = [[first]];
  if (rest.length % 2 === 1) {
    const widest = rest.reduce((best, photo) => (shapeOf(photo) > shapeOf(best) ? photo : best));
    rows.push([widest]);
    rest = rest.filter((photo) => photo !== widest);
  }
  for (let at = 0; at < rest.length; at += 2) rows.push([rest[at], rest[at + 1]]);
  return rows;
};
