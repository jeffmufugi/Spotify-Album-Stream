// Reads Kworb's pages of Spotify's daily charts. Used by api/_places.js.
const NAMES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (text) =>
  text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (whole, number, hex, name) =>
    number || hex ? String.fromCodePoint(number ? Number(number) : Number.parseInt(hex, 16)) : NAMES[name] ?? whole);
const toNumber = (text) => Number(text.replaceAll(",", "")) || 0;
const toMove = (text) => (text === "NEW" ? "new" : text === "RE" ? "back" : Number(text) || null);

const ARTIST = /<a href="\.\.\/artist\/(\w{22})\.html">([^<]*)<\/a>/g;
const SONG = /<a href="\.\.\/track\/(\w{22})\.html">([^<]*)<\/a>/;

// { date, songs }: each song with the day's streams, how many places it moved since the day before, and how many
// days it has ever been on the chart.
export const readChart = (html, most) => {
  const date = html.match(/(\d{4})\/(\d\d)\/(\d\d)/)?.slice(1).join("-") ?? null;
  const songs = (html.match(/<tr[ >].*?<\/tr>/gs) ?? []).flatMap((row) => {
    const song = row.match(SONG);
    const artists = [...row.matchAll(ARTIST)].map(([, id, name]) => ({ id, name: decode(name) }));
    const cells = [...row.matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map(([, text]) => text.trim());
    const day = toNumber(cells[6] ?? "");
    if (!song || artists.length === 0 || !day) return [];
    return [{ id: song[1], name: decode(song[2]), artist: artists[0].name, artistId: artists[0].id, artists, day, move: toMove(cells[1]), days: toNumber(cells[3] ?? "") }];
  });
  return { date, songs: songs.slice(0, most) };
};
