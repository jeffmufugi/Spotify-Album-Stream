import { readFile, writeFile } from "node:fs/promises";

// src/similar.json: who fans of an artist also like, from the artist answers the charts already ask for.
// { artists: { [id]: [name, photo] }, similar: { [id]: [id, …] } }, the closest first.
const OUT = new URL("../src/similar.json", import.meta.url);
const MOST = 30;
const PHOTO = "https://i.scdn.co/image/";

export const similarOf = (artist) =>
  (artist.relatedContent?.relatedArtists?.items ?? [])
    .map(({ id, profile, visuals }) => ({ id, name: profile?.name, image: visuals?.avatarImage?.sources?.[0]?.url }))
    .filter(({ id, name, image }) => id && name && image?.startsWith(PHOTO))
    .slice(0, MOST);

// Adds the new lists to the ones saved before.
export const saveSimilar = async (lists) => {
  const saved = JSON.parse(await readFile(OUT, "utf8").catch(() => '{"artists":{},"similar":{}}'));
  for (const [id, list] of lists) {
    if (list.length === 0) continue;
    saved.similar[id] = list.map((artist) => artist.id);
    for (const { id, name, image } of list) saved.artists[id] = [name, image.replace(PHOTO, "")];
  }
  const used = new Set(Object.values(saved.similar).flat());
  saved.artists = Object.fromEntries(Object.entries(saved.artists).filter(([id]) => used.has(id)));
  await writeFile(OUT, `${JSON.stringify(saved)}\n`);
};
