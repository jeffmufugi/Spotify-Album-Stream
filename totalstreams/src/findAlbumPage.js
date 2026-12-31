import { getJson } from "./api";
import { plain, songKey } from "./appleMusic";
import { fetchArtist } from "./artist";

// A live or piano version isn't the original, so it only matches another one of its kind.
const VERSIONS = ["live", "remix", "acoustic", "unplugged", "piano", "demo", "instrumental", "sped up", "slowed", "karaoke", "taylor.s version"];
const versionOf = (name) => VERSIONS.filter((word) => new RegExp(`[(\\[-].*\\b${word}\\b`, "i").test(name)).join();

// Finds the page here for an album that came from Apple Music: { to, state }, or null when Spotify doesn't
// have it. `album` is its name, and `song` one of its songs, for when only that is known. It starts with
// what the artist's own page loads, so opening either makes the other free, and searches only if it has to.
export default async function findAlbumPage(client, { album, song, artist, artistId }) {
  const best = (list, name) =>
    name && (list.find((item) => plain(item.name) === plain(name)) ?? list.find((item) => songKey(item.name) === songKey(name) && versionOf(item.name) === versionOf(name)));

  if (artistId) {
    const known = await client.fetchQuery({ queryKey: ["artistOverview", artistId], queryFn: fetchArtist }).catch(() => null);
    const track = known?.topTracks.find(({ name, albumId }) => !album && albumId && songKey(name) === songKey(song) && versionOf(name) === versionOf(song));
    const found = known && best([known.latest, ...known.albums, ...known.singles].filter(Boolean), album ?? song);
    if (track) return { to: `/album?id=${track.albumId}` };
    if (found) return { to: `/album?id=${found.albumId}`, state: found };
  }

  const title = (album ?? song).replace(/ - (Single|EP)$/, "");
  const query = `${versionOf(title) ? title : title.replace(/[([].*?[)\]]/g, "").trim() || title} ${artist}`.toLowerCase().slice(0, 100);
  const answer = await client.fetchQuery({ queryKey: ["albumSearch", query], queryFn: () => getJson(`/api/search?q=${encodeURIComponent(query)}`) });
  const isTheirs = ({ artists }) => (artists?.items ?? []).some(({ uri, profile }) => uri?.endsWith(`:${artistId}`) || plain(profile.name) === plain(artist));
  const albums = (answer.albums?.items ?? []).map(({ data }) => data).filter((item) => item && isTheirs(item));
  const tracks = (answer.tracks?.items ?? []).map(({ data }) => data).filter((item) => item?.albumOfTrack?.id && isTheirs(item));
  const found = best(albums, album ?? song);
  if (found) return { to: `/album?id=${found.uri.split(":").pop()}` };
  const track = best(tracks, song ?? album);
  return track ? { to: `/album?id=${track.albumOfTrack.id}` } : null;
}
