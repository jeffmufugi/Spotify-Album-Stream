// The covers float by in four columns, each a little out of step with the next. Every column holds
// the same sizes in another order, so the gaps stay even and the columns repeat together.
// Measured in hundredths of the whole picture.
const GAP = 5;
const COLUMNS = [
  { sizes: [22, 18, 21, 19], start: 0 },
  { sizes: [19, 21, 18, 22], start: -13 },
  { sizes: [21, 19, 22, 18], start: -5 },
  { sizes: [18, 22, 19, 21], start: -15 },
];
export const units = (count) => `calc(var(--unit) * ${count})`;
export const SPOTS = COLUMNS.flatMap(({ sizes, start }, column) =>
  sizes.map((size, row) => ({
    left: column * 25 + (25 - size) / 2,
    top: start + sizes.slice(0, row).reduce((sum, above) => sum + above + GAP, 0),
    size,
  }))
);

// Where in `songs` the next ones are that each have a cover of their own.
export const pickFloating = (songs, most, first = 0) => {
  const covers = new Map();
  for (let step = 0; step < songs.length && covers.size < most; step++) {
    const index = (first + step) % songs.length;
    if (!covers.has(songs[index].image)) covers.set(songs[index].image, index);
  }
  return [...covers.values()];
};
