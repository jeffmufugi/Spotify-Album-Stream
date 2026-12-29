// Finds listed words in headlines, for the news and video functions.
// Whole words only, so "EP" doesn't match "keep". Accents and curly quotes don't matter.
export const simple = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[‘’]/g, "'").toLowerCase();
export const matcher = (words) => {
  const options = words.map((word) => simple(word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const pattern = new RegExp(`(?<![a-z0-9])(?:${options})(?![a-z0-9])`, "g");
  return (text) => [...new Set(simple(text).match(pattern) ?? [])];
};
