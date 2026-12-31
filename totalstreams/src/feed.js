import { getJson } from "./api";
import { getResults, plain, songKey } from "./appleMusic";
import browserStore from "./browserStore";
import { dcShows, newReleases, topAlbums, tours, trending } from "./charts.json";
import { isNear, withVenues } from "./tour";
import { isStill, keyOf, songOf, withPicture } from "./youtube";

// What's new from the visitor's artists. None of it uses a RapidAPI request.
const DAY = 24 * 60 * 60 * 1000;
const FEWEST = 12; // Of each kind, so a few artists still fill the page
const PER_ARTIST = 6;
const MOST_VIDEOS = 18;
const eachFor = (artists) => Math.min(4, Math.max(2, Math.ceil(FEWEST / artists.length)));

// Their own pages here, for releases on Discover too.
const albums = [...trending, ...newReleases, ...topAlbums];
const albumIdOf = ({ name, artist }) =>
  albums.find((album) => songKey(album.name) === songKey(name) && songKey(artist).includes(songKey(album.artist)))?.albumId;

export const limitEach = (items, most) => {
  const counts = new Map();
  return items.filter(({ by }) => {
    counts.set(by.id, (counts.get(by.id) ?? 0) + 1);
    return counts.get(by.id) <= most;
  });
};

// The newest releases by a few artists ({ id, name }), with one lookup for all of them. Apple's IDs
// don't change, so the browser keeps them.
const appleIds = browserStore("appleArtists", {}, (saved) => typeof saved === "object" && saved !== null && !Array.isArray(saved));
const findAppleId = async ({ id, name }) => {
  const artists = await getResults("search", { term: name, entity: "musicArtist", limit: "5" });
  const found = artists.find(({ artistName }) => plain(artistName) === plain(name))?.artistId ?? null;
  appleIds.set({ ...appleIds.get(), [id]: found });
  return found;
};
const asked = new Map(); // So two sections asking at once share one request
const appleIdOf = (artist) => {
  const saved = appleIds.get()[artist.id];
  if (saved !== undefined) return Promise.resolve(saved);
  if (!asked.has(artist.id)) asked.set(artist.id, findAppleId(artist).finally(() => asked.delete(artist.id)));
  return asked.get(artist.id);
};
const withAppleIds = async (artists) => {
  const found = await Promise.all(artists.map(async (by) => ({ by, appleId: await appleIdOf(by).catch(() => null) })));
  return found.filter(({ appleId }) => appleId);
};
export const fetchReleases = async (artists, most = 50) => {
  const known = await withAppleIds(artists);
  if (known.length === 0) return [];
  // Apple's order is only roughly the newest first, so a few would miss some.
  const results = await getResults("lookup", { id: known.map(({ appleId }) => appleId).join(","), entity: "album", limit: String(most), sort: "recent" });
  const seen = new Set();
  return results.flatMap((album) => {
    if (album.wrapperType !== "collection" || !album.artworkUrl100) return [];
    const by = known.find(({ appleId, by }) => appleId === album.artistId || plain(album.artistName).includes(plain(by.name)))?.by;
    const [, name, kind = "Album"] = album.collectionName.match(/^(.*?)(?: - (Single|EP))?$/);
    if (!by || seen.has(plain(name))) return []; // The clean version, or a song by two of them
    seen.add(plain(name));
    return [{
      id: String(album.collectionId),
      name,
      title: `${name} by ${album.artistName}`,
      type: kind,
      artist: album.artistName,
      by,
      at: album.releaseDate,
      image: album.artworkUrl100.replace(/[^/]+$/, "640x640bb.webp"),
      url: album.collectionViewUrl.split("?")[0],
    }];
  });
};

// Few enough of each artist's that one doesn't take over.
export const spreadOut = (items, artists) => limitEach(items, eachFor(artists));

// All of them from the last nine months, the newest first. Pages show some at a time (see spreadOut).
export const findReleases = async (artists) => {
  const releases = (await fetchReleases(artists)).filter(({ at }) => Date.now() - new Date(at) < 270 * DAY);
  return releases.sort((a, b) => new Date(b.at) - new Date(a.at)).map((release) => ({ kind: "release", ...release, albumId: albumIdOf(release) }));
};

// The artists' own songs, up to `most` each (fewer come back much faster), in the shape playlists keep them but without Spotify's IDs.
export const findSongs = async (artists, most = 100) => {
  const known = await withAppleIds(artists);
  if (known.length === 0) return [];
  const results = await getResults("lookup", { id: known.map(({ appleId }) => appleId).join(","), entity: "song", limit: String(most) });
  return results.flatMap((song) => {
    const by = known.find(({ appleId }) => appleId === song.artistId)?.by;
    if (!by || song.kind !== "song" || !song.previewUrl || !song.artworkUrl100 || song.trackExplicitness === "cleaned") return [];
    return [{
      id: `apple-${song.trackId}`,
      name: song.trackName.replace(/ \[[^\]]*\]| \((from|music from) [^)]*\)/gi, "") || song.trackName, // Which film or edition
      artist: by.name,
      artistId: by.id,
      image: song.artworkUrl100.replace(/[^/]+$/, "300x300bb.webp"),
      streams: 0, // Apple doesn't say
      year: song.releaseDate?.slice(0, 4),
      genre: song.primaryGenreName,
      album: song.collectionName,
      apple: song.trackViewUrl,
      preview: song.previewUrl,
    }];
  });
};

// The year each song came out, by its preview, for songs with an Apple Music link. One lookup for all of them.
export const findYears = async (songs) => {
  const ids = new Map(songs.map(({ apple, preview }) => [apple?.match(/[?&]i=(\d+)/)?.[1], preview]).filter(([id]) => id));
  if (ids.size === 0) return {};
  const results = await getResults("lookup", { id: [...ids.keys()].join(",") });
  return Object.fromEntries(results.map(({ trackId, releaseDate }) => [ids.get(String(trackId)), releaseDate?.slice(0, 4)]));
};

// A release's songs out of Apple's answer, in the shape playlists keep them.
const tracksOf = ({ name: album, by, image }, results) =>
  results
    .filter(({ kind }) => kind === "song")
    .sort((a, b) => a.discNumber - b.discNumber || a.trackNumber - b.trackNumber)
    .map((song) => ({
      id: `apple-${song.trackId}`,
      name: song.trackName,
      artist: by.name,
      artistId: by.id,
      image: image.replace("640x640bb", "300x300bb"),
      streams: 0, // Apple doesn't say
      album,
      apple: song.trackViewUrl,
      preview: song.previewUrl,
      length: song.trackTimeMillis,
    }));

// The first song on each album from charts.json, by the album's ID.
export const findNewSongs = async (albums) => {
  const artists = [...new Map(albums.map(({ artistId, artist }) => [artistId, { id: artistId, name: artist }])).values()].filter(({ id }) => id);
  const releases = await fetchReleases(artists);
  const matches = albums.flatMap((album) => {
    const theirs = releases.filter(({ by }) => by.id === album.artistId);
    const release = theirs.find(({ name }) => name.toLowerCase() === album.name.toLowerCase()) ?? theirs.find(({ name }) => songKey(name) === songKey(album.name));
    return release ? [{ release, albumId: album.albumId }] : [];
  });
  const songs = await findFirstSongs(matches.map(({ release }) => release));
  return Object.fromEntries(matches.filter(({ release }) => songs[release.id]).map(({ release, albumId }) => [albumId, { ...songs[release.id], albumId }]));
};

// Every song on a release from findReleases.
export const findTracks = async (release) => tracksOf(release, await getResults("lookup", { id: release.id, entity: "song", limit: "200" }));

// The first song with a preview on each release, by the release's ID, with one lookup for all of them.
export const findFirstSongs = async (releases) => {
  if (releases.length === 0) return {};
  const results = await getResults("lookup", { id: releases.map(({ id }) => id).join(","), entity: "song", limit: "5" });
  return Object.fromEntries(
    releases.map((release) => [release.id, tracksOf(release, results.filter(({ collectionId }) => String(collectionId) === release.id)).find(({ preview }) => preview)])
  );
};

export const findVideos = async (artists) => {
  const lists = await Promise.all(
    artists.map(async (by) => {
      const { latest } = await Promise.race([
        getJson(`/api/artistvideos?id=${by.id}`),
        new Promise((resolve) => setTimeout(resolve, 7000, { latest: [] })),
      ]).catch(() => ({ latest: [] }));
      return latest.map((video) => ({ kind: "video", ...video, by, at: video.published, source: "youtube", show: "YouTube", artist: by.name, name: songOf(video.title) }));
    })
  );
  const recent = lists
    .flat()
    .filter(({ title, at }) => !isStill(title) && Date.now() - new Date(at) < 120 * DAY)
    .sort((a, b) => new Date(b.at) - new Date(a.at));
  const once = recent.filter((video, index) => recent.findIndex((other) => other.by.id === video.by.id && keyOf(other.name) === keyOf(video.name)) === index);
  return Promise.all(limitEach(once, PER_ARTIST).slice(0, MOST_VIDEOS).map(withPicture));
};

// Every show by the artists, the ones near the visitor first.
export const findShows = (artists, area) =>
  artists
    .flatMap((by) => {
      const tour = tours.find(({ artistId }) => artistId === by.id) ?? { total: 0, dates: [] };
      const { dates } = withVenues(tour, dcShows.find(({ artistId }) => artistId === by.id)?.dates ?? []);
      return dates.map((date) => ({ ...date, by, near: isNear(date, area) }));
    })
    .sort((a, b) => b.near - a.near || new Date(a.at) - new Date(b.at));
