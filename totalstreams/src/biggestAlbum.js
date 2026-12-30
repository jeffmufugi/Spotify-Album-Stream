import charts from "./charts.json" with { type: "json" };

// "SOS Deluxe: LANA" and "SOS" are the same album here.
const baseName = (name) =>
  name.toLowerCase().replace(/\s*[([].*$/, "").replace(/\s*\b(deluxe|expanded|anniversary|collector'?s|edition)\b.*$/, "").trim() || name.toLowerCase();

// The artist's most streamed album, with at least how many streams it has, from what their page already
// loads. The most streamed albums of all have exact totals in charts.json. For the rest, their top songs are
// added up by album. Spotify's own order isn't used, as it puts new albums and Christmas ones first.
export const findBiggest = (artistId, albums, topTracks) => {
  const own = [...new Map(albums.filter(({ type }) => type === "ALBUM").map((album) => [album.albumId, album])).values()];
  if (new Set(own.map(({ name }) => baseName(name))).size < 2) return null; // Nothing to be bigger than

  const [exact] = charts.streamedAlbums.filter((album) => album.artistId === artistId).sort((a, b) => b.streams - a.streams);
  const listed = exact && (own.find(({ albumId }) => albumId === exact.albumId) ?? own.find(({ name }) => baseName(name) === baseName(exact.name)));
  if (listed) return { ...listed, streams: listed.albumId === exact.albumId ? exact.streams : countOf(listed, topTracks) };

  const totals = new Map(); // By name, as an artist's top songs can be spread over two editions
  for (const album of own) {
    const name = baseName(album.name);
    totals.set(name, (totals.get(name) ?? 0) + countOf(album, topTracks));
  }
  const [[name, total]] = [...totals].sort((a, b) => b[1] - a[1]);
  if (!total) return null;
  const [biggest] = own.filter((album) => baseName(album.name) === name).sort((a, b) => countOf(b, topTracks) - countOf(a, topTracks));
  return { ...biggest, streams: countOf(biggest, topTracks) };
};

const countOf = ({ albumId }, topTracks) =>
  topTracks.reduce((sum, track) => (track.albumId === albumId ? sum + track.streams : sum), 0);

// Some albums only come with their year.
const timeOf = ({ date, year }) => new Date(date ?? String(year)).getTime() || 0;
export const newestFirst = (albums) => [...albums].sort((a, b) => timeOf(b) - timeOf(a));

// Which of the albums in a list is the biggest one: the same edition if it's there, else another.
export const pickBiggest = (albums, biggest) =>
  biggest &&
  (albums.find(({ albumId }) => albumId === biggest.albumId) ?? albums.find(({ name }) => baseName(name) === baseName(biggest.name)))?.albumId;
