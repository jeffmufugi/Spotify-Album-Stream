// The parts of save-history.mjs that only work with what they're given.
const HOUR = 60 * 60 * 1000;
export const MOST_ALBUMS = 70; // A lookup each, so about 2,100 a month

// What to follow: what's trending and new first, then the biggest albums.
export const albumsOf = ({ trending, newReleases, trendingSongs, streamedAlbums, topAlbums }, most = MOST_ALBUMS) =>
  [...new Set([trending, newReleases, trendingSongs, streamedAlbums, topAlbums].flatMap((list) => (list ?? []).map(({ albumId }) => albumId)).filter(Boolean))].slice(0, most);

// The day a check counts for. The update runs at 23:30 UTC and sometimes starts after midnight, so a day goes on until noon.
export const dayOf = (now) => new Date(now - 12 * HOUR).toISOString().slice(0, 10);

const idOf = (uri) => uri?.split(":").pop();

// An album's songs as rows of the table. Ones Spotify shows no count for are left out.
export const rowsOf = (albumId, data, now) =>
  (data?.data?.album?.tracks?.items ?? []).flatMap(({ track }) => {
    const streams = Number(track.playcount);
    const [by] = track.artists?.items ?? [];
    if (!(streams > 0) || !by) return [];
    return [{ song_id: idOf(track.uri), day: dayOf(now), streams, album_id: albumId, artist_id: idOf(by.uri), name: track.name, artist: by.profile.name, checked: new Date(now).toISOString() }];
  });

// A song on two of the albums is saved once, as one save can't have the same row twice.
export const withoutRepeats = (rows) => [...new Map(rows.map((row) => [row.song_id, row])).values()];
