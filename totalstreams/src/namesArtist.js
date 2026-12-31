// Whether a title names an artist, written the same way, so "Future" isn't "the future".
const letter = /[\p{L}\p{N}]/u;
export const namesArtist = (title, name) => {
  const at = title.indexOf(name);
  return at >= 0 && !letter.test(title[at - 1] ?? "") && !letter.test(title[at + name.length] ?? "");
};
