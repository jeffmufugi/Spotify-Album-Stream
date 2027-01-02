// Who to meet next on "New to you", from public/newtoyou.json (see scripts/new-artists.mjs).

// The same numbers between 0 and 1 for the same seed, so the order holds still until it's shuffled
export const randomFrom = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const FITTING = 4; // That fit the visitor, in every strip
const ALIKE = 3; // Artists two big ones have in common, to count as close

// The big artists to start from: the visitor's own, then the ones closest to those, then the ones close to these, and then a mix,
// where the next one is as unlike the last few as it gets. `loved` are artist IDs. After a shuffle, the ones just `shown` (IDs)
// make way for others, but for a few that fit the visitor.
export const lineUp = (guides, loved, random, shown = []) => {
  const mine = new Set(loved);
  const isMine = ({ id }) => mine.has(id);
  const closeness = ({ near }) => near.filter((id) => mine.has(id)).length;
  const mixed = guides.map((guide) => [random(), guide]).sort(([a], [b]) => a - b).map(([, guide]) => guide);
  const close = mixed.filter((guide) => !isMine(guide) && closeness(guide) > 0).sort((a, b) => closeness(b) - closeness(a));
  const line = [...mixed.filter(isMine), ...close];
  const around = new Set(line.flatMap(({ id, near }) => [id, ...near]));
  const common = ({ near }) => near.filter((id) => around.has(id)).length;
  line.push(...mixed.filter((guide) => !line.includes(guide) && common(guide) >= ALIKE).sort((a, b) => common(b) - common(a)));
  const fits = new Set(line);
  const rest = mixed.filter((guide) => !line.includes(guide));
  while (rest.length > 0) {
    const last = line.slice(-4);
    const shared = (guide) => last.filter((other) => other.near.includes(guide.id) || other.near.some((id) => guide.near.includes(id))).length;
    const next = rest.reduce((best, guide) => (shared(guide) < shared(best) ? guide : best));
    line.push(...rest.splice(rest.indexOf(next), 1));
  }
  if (shown.length === 0) return line;
  const isSeen = ({ id }) => shown.includes(id);
  const fresh = line.filter((guide) => !isSeen(guide));
  const fitting = fresh.filter((guide) => fits.has(guide));
  const again = line.filter((guide) => isSeen(guide) && fits.has(guide)).slice(0, Math.max(0, FITTING - fitting.length));
  const first = [...again, ...fresh];
  return [...first, ...line.filter((guide) => !first.includes(guide))];
};

// The smaller artist for someone who likes `guide`, or null when they've met them all. Closest to the guide first, but one that
// fans of their other artists also play, or that's close to an artist they kept, comes sooner. `loved`, `kept` and `met` are sets
// of artist IDs.
export const pickFor = (guide, guides, { loved, kept, met }) => {
  const left = guide.like.filter((id) => !loved.has(id) && !kept.has(id) && !met.has(id));
  const scoreOf = (id) => {
    const others = guides.filter((other) => other.id !== guide.id && other.like.includes(id));
    const shared = others.filter((other) => loved.has(other.id)).length;
    const near = [guide, ...others].filter(({ like }) => like.some((other) => kept.has(other))).length;
    return 1 / (guide.like.indexOf(id) + 5) + shared * 0.15 + near * 0.05;
  };
  return left.sort((a, b) => scoreOf(b) - scoreOf(a))[0] ?? null;
};

// The next one from the same big artist, or else from the one after: { guide, id }, or null when there's nobody left.
export const nextFrom = (guideId, guides, about) => {
  const at = Math.max(0, guides.findIndex(({ id }) => id === guideId));
  for (const guide of [...guides.slice(at), ...guides.slice(0, at)]) {
    const id = pickFor(guide, guides, about);
    if (id) return { guide, id };
  }
  return null;
};

// Another of the visitor's own big artists who leads to them too, when `guide` is one of theirs. Never one they haven't picked.
export const alsoLiked = (id, guide, guides, mine) =>
  (mine.has(guide.id) && guides.find((other) => other.id !== guide.id && mine.has(other.id) && other.like.includes(id))) || null;
