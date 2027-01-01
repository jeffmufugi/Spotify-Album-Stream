// Finds an album and its songs on Apple Music with Apple's public lookup, which needs no key.
const APPLE = "https://itunes.apple.com";

export const plain = (text) =>
  text
    .normalize("NFKD")
    .replace(/ - (single|ep|from .*)$/i, "")
    .replace(/[([](feat|ft|with)\b.*?[)\]]/gi, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^\p{L}\p{N}]/gu, "");
// The name without its edition, such as "(Deluxe)".
const withoutEdition = (text) => text.replace(/\(.*?\)|\[.*?\]/g, "").trim() || text;
const base = (text) => plain(withoutEdition(text));

// Also songs where they're the guest, which Apple only says in the title: "… (feat. Doja Cat)".
const isBy = ({ artistName, trackName }, artist) =>
  plain(artistName).includes(plain(artist)) || plain(trackName.replace(/[()[\]]/g, " ")).includes(plain(artist));

export const getResults = async (path, params) => {
  const response = await fetch(`${APPLE}/${path}?${new URLSearchParams({ country: "US", ...params })}`);
  if (!response.ok) throw new Error(`Apple answered ${response.status}`);
  return (await response.json()).results;
};

// Tells whether two titles are the same song, whatever its edition or guests.
export const songKey = base;

// An artist's music videos, the closest to the original song first.
export const fetchAppleVideos = async (artist) =>
  (await artistList(artist, "musicVideo"))
    .filter((video) => video.kind === "music-video" && video.trackViewUrl && video.artworkUrl100 && isBy(video, artist))
    .map((video) => ({
      id: String(video.trackId),
      source: "apple",
      show: "Apple Music",
      name: video.trackName,
      title: `${video.artistName}: ${video.trackName}`,
      artist: video.artistName,
      published: video.releaseDate,
      image: video.artworkUrl100.replace(/[^/]+$/, "1600x900mv.webp"),
      url: video.trackViewUrl.split("?")[0],
    }))
    .sort((a, b) => a.name.length - b.name.length);

// Used until the album is found, and for albums Apple doesn't have.
export const appleSearch = (name, artist = "") =>
  `https://music.apple.com/us/search?${new URLSearchParams({ term: `${name} ${artist}`.trim() })}`;

// Apple's searches leave out most explicit releases, but an artist's own list includes them.
const artistList = async (artist, entity) => {
  const artists = await getResults("search", { term: artist, entity: "musicArtist", limit: "5" });
  const match = artists.find(({ artistName }) => plain(artistName) === plain(artist));
  return match ? getResults("lookup", { id: match.artistId, entity, limit: "200" }) : [];
};
const albumsFromSongs = (name, artist) =>
  getResults("search", { term: `${withoutEdition(name)} ${artist}`, entity: "song", limit: "50" });

// The album itself, as Apple lists it.
export const findAlbum = async (name, artist, trackCount) => {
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
  return best(await artistList(artist, "album")) ?? best(await albumsFromSongs(name, artist));
};

// Returns the album's link, and a link and 30-second preview per track, or null when Apple doesn't have the album.
export const fetchAppleLinks = async ({ name, artist, tracks }) => {
  const album = await findAlbum(name, artist, tracks.length);
  if (!album) return null;

  const url = album.collectionViewUrl.split("?")[0]; // Without the song a search result points to
  const songs = (await getResults("lookup", { id: album.collectionId, entity: "song", limit: "200" }).catch(() => []))
    .filter(({ wrapperType, trackViewUrl }) => wrapperType === "track" && trackViewUrl);
  const songFor = (track, index) =>
    songs.find((song) => plain(song.trackName) === plain(track.name)) ??
    (songs.length === tracks.length ? songs[index] : songs.find((song) => base(song.trackName) === base(track.name)));
  return {
    url,
    tracks: tracks.map((track, index) => {
      const song = songFor(track, index);
      return { url: song?.trackViewUrl ?? url, preview: song?.previewUrl };
    }),
  };
};

// Returns a link and 30-second preview for each of an artist's songs, in the same order. Songs
// Apple doesn't have are left empty.
export const fetchAppleSongs = async ({ artist, tracks }) => {
  const find = (songs, track) => {
    const score = (song) =>
      (plain(song.trackName) === plain(track.name) ? 2 : 0) + (song.trackExplicitness !== "cleaned" ? 1 : 0);
    return songs
      .filter(
        (song) =>
          song.trackViewUrl &&
          isBy(song, artist) &&
          [plain, base].some((same) => same(song.trackName) === same(track.name))
      )
      .sort((a, b) => score(b) - score(a))[0];
  };
  const songs = await artistList(artist, "song");
  return Promise.all(
    tracks.map(async (track) => {
      const song =
        find(songs, track) ??
        find(
          await getResults("search", { term: `${withoutEdition(track.name)} ${artist}`, entity: "song", limit: "25" }).catch(() => []),
          track
        );
      return (
        song && {
          url: song.trackViewUrl,
          preview: song.previewUrl,
          artistId: plain(song.artistName) === plain(artist) ? song.artistId : undefined, // Not when they're a guest
        }
      );
    })
  );
};
