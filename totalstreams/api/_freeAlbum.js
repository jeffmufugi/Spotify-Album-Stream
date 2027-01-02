import charts from "../src/charts.json" with { type: "json" };
import { decode, readList } from "./_daily.js";

// A trending album's songs and their streams without RapidAPI: the songs from Apple Music, and each one's streams from
// Kworb's list of the artist's songs. Used when the month's lookups have run out, and to update the trending albums.
const CLOSE = 0.02;

export const ask = async (url, signal) => {
  const response = await fetch(url, { headers: { "User-Agent": "music-stats-site/1.0" }, signal });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
};
const exact = (name) => name.normalize("NFKC").replace(/[’‘]/g, "'").trim().toLowerCase();
// Without accents, punctuation, guests and the movie it's from, so "(Revisited)" is the same as "- Revisited"
export const loose = (name) =>
  name.replace(/\s*[([](?:feat|ft|with)\.? .*?[)\]]/gi, "").replace(/(\S)\s+(?:feat|ft)\. .*$/i, "$1").replace(/(\S)\s*[-([]\s*from .*$/i, "$1").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}<=+]/gu, "") || exact(name);

// Each song with its row on the list. A name can have more than one row, for other versions of the song. The very same
// name comes first, then the one with the most streams.
export const matchSongs = (songs, rows) => {
  const left = new Set(rows.map((row) => ({ ...row, name: decode(row.name) })));
  const take = (song, by) => {
    const [row] = [...left].filter(({ name }) => by(name) === by(song.name)).sort((a, b) => b.total - a.total);
    left.delete(row);
    return row;
  };
  const found = songs.map((song) => take(song, exact));
  return songs.flatMap((song, index) => {
    const row = found[index] ?? take(song, loose);
    return row ? [{ ...song, id: row.id, streams: row.total }] : [];
  });
};

// { total, songs }, or an error unless the songs add up to the album's own total.
export const fetchFreeAlbum = async ({ albumId, appleId, country = "us", artistId }, signal = AbortSignal.timeout(8000)) => {
  const list = (page) => ask(`https://kworb.net/spotify/artist/${artistId}_${page}.html`, signal).then((res) => res.text()).then(readList);
  const [apple, albums, all] = await Promise.all([
    ask(`https://itunes.apple.com/lookup?${new URLSearchParams({ id: appleId, entity: "song", limit: "200", country })}`, signal).then((res) => res.json()),
    list("albums"),
    list("songs"),
  ]);
  const total = albums.rows.find(({ id }) => id === albumId)?.total;
  const listed = apple.results
    .filter(({ wrapperType, kind }) => wrapperType === "track" && kind === "song")
    .map(({ trackName, trackTimeMillis }) => ({ name: trackName, ms: trackTimeMillis ?? 0 }));
  const songs = matchSongs(listed, all.rows);
  const sum = songs.reduce((all, { streams }) => all + streams, 0);
  if (!total || Math.abs(sum - total) > total * CLOSE) throw new Error(`Album ${albumId}: songs add up to ${sum}, not ${total}`);
  return { total: sum, songs };
};

// The same answers RapidAPI gives, as far as the site uses them, or null for albums that aren't trending.
const find = (id) => [...charts.trending, ...(charts.moreAlbums ?? [])].find(({ albumId }) => albumId === id);
const toArtists = ({ artist, artistId }) => ({ items: [{ uri: `spotify:artist:${artistId}`, profile: { name: artist } }] });

export const freeAnswer = async (route, id) => {
  const album = find(id);
  if (!album?.artistId) return null;
  if (route === "albummeta") {
    const { name, image, date } = album;
    return { data: { album: { name, type: "ALBUM", artists: toArtists(album), coverArt: { sources: [{ url: image, width: 300, height: 300 }] }, date: { isoString: new Date(date).toISOString(), precision: "DAY" } } } };
  }
  if (route !== "album") return null;
  const { songs } = await fetchFreeAlbum(album);
  const items = songs.map(({ id: song, name, streams, ms }, index) => ({
    uid: `${song}-${index}`,
    track: { uri: `spotify:track:${song}`, name, playcount: String(streams), duration: { totalMilliseconds: ms }, artists: toArtists(album) },
  }));
  return { data: { album: { tracks: { totalCount: items.length, items } } } };
};
