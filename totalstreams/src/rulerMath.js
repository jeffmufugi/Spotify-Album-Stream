// Where the slider is, counted in lines from the first. When it loops, it goes on past the ends, so 21 of 20 is the first again.
export const wrap = (spot, count) => ((Math.round(spot) % count) + count) % count;
export const clamp = (spot, count) => Math.min(count - 1, Math.max(0, spot));

// The closest line to `spot` that stands for `index`
export const nearest = (spot, index, count, loops) => {
  if (!loops) return clamp(index, count);
  const ahead = wrap(index - Math.round(spot), count);
  return Math.round(spot) + (ahead > count / 2 ? ahead - count : ahead);
};

// Where it comes to rest after it's let go at `speed` lines per millisecond
const GLIDE = 220;
export const restOf = (spot, speed, count, loops) => {
  const rest = Math.round(spot + speed * GLIDE);
  return loops ? rest : clamp(rest, count);
};
