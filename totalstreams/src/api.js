export const getJson = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
};

// Spotify serves each album cover in several sizes; these pick the size to use (640px here).
const coverSize = (size) => (url) => url?.replace(/ab67616d0000[0-9a-f]{4}/, `ab67616d0000${size}`);
export const tinyCover = coverSize("4851"); // 64px, for reading its colors
// Artist photos have sizes of their own.
export const tinyPhoto = (url) => url?.replace(/ab6761610000[0-9a-f]{4}/, "ab6761610000f178"); // 160px
export const largeCover = coverSize("b273");
export const bigCover = (url) => largeCover(url)?.replace("300x300bb", "640x640bb"); // From Spotify or Apple
export const heroCover = coverSize("82c1"); // 2000px, for the top of the home page

// An album's songs with their streams.
export const fetchAlbum = async ({ queryKey: [, albumId] }) => {
  const { data } = await getJson(`/api/album?id=${albumId}`);
  const tracks = data.album.tracks.items.map(({ uid, track }) => ({
    uid,
    id: track.uri.split(":").pop(),
    name: track.name,
    streams: Number(track.playcount) || 0,
    ms: track.duration?.totalMilliseconds ?? 0,
    artists: track.artists.items.map((a) => ({ id: a.uri.split(":").pop(), name: a.profile.name })),
  }));
  return { tracks, total: tracks.reduce((sum, track) => sum + track.streams, 0) };
};

export const fetchAlbumMeta = async ({ queryKey: [, albumId] }) => {
  const { album } = (await getJson(`/api/albummeta?id=${albumId}`)).data;
  return {
    name: album.name,
    image: album.coverArt.sources[0]?.url,
    artist: album.artists?.items[0]?.profile.name,
    type: album.type,
    date: album.date?.isoString,
    precision: album.date?.precision,
    year: album.date?.isoString?.slice(0, 4),
    // Up to 10 popular albums by the same artist, often including this one.
    more: (album.moreAlbumsByArtist?.items ?? [])
      .flatMap(({ discography }) => discography.popularReleases.items)
      .map(({ releases }) => {
        const release = releases.items[0];
        return {
          albumId: release.id,
          name: release.name,
          artist: album.artists?.items[0]?.profile.name,
          image: release.coverArt.sources[0]?.url,
          year: release.date.year,
        };
      }),
  };
};
