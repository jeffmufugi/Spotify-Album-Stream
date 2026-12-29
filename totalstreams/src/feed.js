import { getJson } from "./api";
import { getResults, plain, songKey } from "./appleMusic";
import browserStore from "./browserStore";
import { dcShows, newReleases, topAlbums, tours, trending } from "./charts.json";
import { isNear, withVenues } from "./tour";
import { isStill, keyOf, songOf, withPicture } from "./youtube";

// What's new from the visitor's artists. None of it uses a RapidAPI request.
const DAY = 24 * 60 * 60 * 1000;
const MOST = 16;
const EACH = 2; // Of one kind from one artist

// Their own pages here, for releases on Discover too.
const albums = [...trending, ...newReleases, ...topAlbums];
const albumIdOf = ({ name, artist }) =>
  albums.find((album) => songKey(album.name) === songKey(name) && songKey(artist).includes(songKey(album.artist)))?.albumId;

const limitEach = (items, most) => {
  const counts = new Map();
  return items.filter(({ by }) => {
    counts.set(by.id, (counts.get(by.id) ?? 0) + 1);
    return counts.get(by.id) <= most;
  });
};

// The newest releases by a few artists ({ id, name }), with one lookup for all of them. Apple's IDs
// don't change, so the browser keeps them.
const appleIds = browserStore("appleArtists", {}, (saved) => typeof saved === "object" && saved !== null && !Array.isArray(saved));
const appleIdOf = async ({ id, name }) => {
  const saved = appleIds.get()[id];
  if (saved !== undefined) return saved;
  const artists = await getResults("search", { term: name, entity: "musicArtist", limit: "5" });
  const found = artists.find(({ artistName }) => plain(artistName) === plain(name))?.artistId ?? null;
  appleIds.set({ ...appleIds.get(), [id]: found });
  return found;
};
const fetchReleases = async (artists) => {
  const found = await Promise.all(artists.map(async (by) => ({ by, appleId: await appleIdOf(by).catch(() => null) })));
  const known = found.filter(({ appleId }) => appleId);
  if (known.length === 0) return [];
  const results = await getResults("lookup", { id: known.map(({ appleId }) => appleId).join(","), entity: "album", limit: "6", sort: "recent" });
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
      type: kind,
      artist: album.artistName,
      by,
      at: album.releaseDate,
      image: album.artworkUrl100.replace(/[^/]+$/, "640x640bb.webp"),
      url: album.collectionViewUrl.split("?")[0],
    }];
  });
};

export const findReleases = async (artists) => {
  const releases = (await fetchReleases(artists)).filter(({ at }) => Date.now() - new Date(at) < 270 * DAY);
  return limitEach(
    releases.sort((a, b) => new Date(b.at) - new Date(a.at)).map((release) => ({ kind: "release", ...release, albumId: albumIdOf(release) })),
    EACH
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
  return Promise.all(limitEach(once, EACH).slice(0, 6).map(withPicture));
};

// Each artist's show near the visitor, or else their next one.
export const findShows = (artists, area) =>
  artists
    .flatMap((by) => {
      const tour = tours.find(({ artistId }) => artistId === by.id) ?? { total: 0, dates: [] };
      const { dates } = withVenues(tour, dcShows.find(({ artistId }) => artistId === by.id)?.dates ?? []);
      const near = dates.find((date) => isNear(date, area));
      const next = near ?? dates[0];
      return next ? [{ kind: "show", ...next, by, near: Boolean(near) }] : [];
    })
    .sort((a, b) => b.near - a.near || new Date(a.at) - new Date(b.at));

// Takes turns between the kinds, so the row never looks like one list.
export const mixFeed = (...lists) => {
  const mixed = [];
  for (let i = 0; i < Math.max(...lists.map(({ length }) => length)); i += 1) mixed.push(...lists.flatMap((list) => list[i] ?? []));
  return mixed.slice(0, MOST);
};
