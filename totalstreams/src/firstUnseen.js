// Where to open a list: the highest one they haven't seen, or else the one they saw longest ago.
export default (ids, saved) => {
  const index = ids.findIndex((id) => !saved.includes(id));
  if (index >= 0) return index;
  const order = ids.map((id) => saved.indexOf(id));
  return Math.max(0, order.indexOf(Math.min(...order)));
};
