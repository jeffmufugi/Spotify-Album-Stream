// Finds an album and its songs on Apple Music with Apple's public lookup, which needs no key.
const APPLE = "https://itunes.apple.com";

const plain = (text) =>
  text
    .normalize("NFKD")
    .replace(/ - (single|ep)$/i, "")
    .replace(/[([](feat|ft|with)\b.*?[)\]]/gi, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^\p{L}\p{N}]/gu, "");
// The name without its edition, such as "(Deluxe)".
const withoutEdition = (text) => text.replace(/\(.*?\)|\[.*?\]/g, "").trim() || text;
const base = (text) => plain(withoutEdition(text));

const getResults = async (path, params) => {
  const response = await fetch(`${APPLE}/${path}?${new URLSearchParams({ country: "US", ...params })}`);
  if (!response.ok) throw new Error(`Apple answered ${response.status}`);
  return (await response.json()).results;
};

// Used until the album is found, and for albums Apple doesn't have.
export const appleSearch = (name, artist = "") =>
  `https://music.apple.com/us/search?${new URLSearchParams({ term: `${name} ${artist}`.trim() })}`;

// Apple's album search leaves out explicit albums, but an artist's list and the song search
// include them.
const artistAlbums = async (artist) => {
  const artists = await getResults("search", { term: artist, entity: "musicArtist", limit: "5" });
  const match = artists.find(({ artistName }) => plain(artistName) === plain(artist));
  return match ? getResults("lookup", { id: match.artistId, entity: "album", limit: "200" }) : [];
};
const albumsFromSongs = (name, artist) =>
  getResults("search", { term: `${withoutEdition(name)} ${artist}`, entity: "song", limit: "50" });

const findAlbum = async (name, artist, trackCount) => {
  const score = (album) =>
    (plain(album.collectionName) === plain(name) ? 4 : 0) +
    (album.collectionExplicitness === "explicit" ? 2 : 0) +
    (album.trackCount === trackCount ? 1 : 0);
  const best = (albums) =>
    albums
      .filter(
        (album) =>
          album.collectionViewUrl &&
          base(album.collectionName) === base(name) &&
          plain(album.artistName).includes(plain(artist))
      )
      .sort((a, b) => score(b) - score(a))[0];
  return best(await artistAlbums(artist)) ?? best(await albumsFromSongs(name, artist));
};

// Returns the album's link and one link per track, or null when Apple doesn't have the album.
export const fetchAppleLinks = async ({ name, artist, tracks }) => {
  const album = await findAlbum(name, artist, tracks.length);
  if (!album) return null;

  const url = album.collectionViewUrl.split("?")[0]; // Without the song a search result points to
  const songs = (await getResults("lookup", { id: album.collectionId, entity: "song", limit: "200" }).catch(() => []))
    .filter(({ wrapperType, trackViewUrl }) => wrapperType === "track" && trackViewUrl);
  const linkFor = (track, index) =>
    songs.find((song) => plain(song.trackName) === plain(track.name)) ??
    (songs.length === tracks.length ? songs[index] : songs.find((song) => base(song.trackName) === base(track.name)));
  return { url, tracks: tracks.map((track, index) => linkFor(track, index)?.trackViewUrl ?? url) };
};
