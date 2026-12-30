import { getJson } from "./api";
import { findBiggest } from "./biggestAlbum";
import { toTour } from "./tour";

// What the artist and versus pages know about an artist, from one RapidAPI request.
export const BILLION = 1e9;

const idOf = (uri) => uri?.split(":").pop();

// Spotify gives dates in two shapes: a full string, or separate numbers.
const dateOf = ({ isoString, year, month = 1, day = 1 }) => isoString ?? new Date(Date.UTC(year, month - 1, day)).toISOString();

export const toAlbums = (albums, artist) =>
  (albums?.items ?? []).map(({ releases }) => {
    const release = releases.items[0];
    return {
      albumId: release.id,
      name: release.name,
      artist,
      image: release.coverArt.sources[0]?.url,
      type: release.type,
      year: release.date.year,
      date: dateOf(release.date),
      precision: release.date.precision,
    };
  });

// The newest release. Spotify may list the same album twice, so prefer the copy from the
// album list, which has the full date.
const toLatest = (release, albums, artist) => {
  if (!release?.id) return null;
  const listed = albums.find(({ albumId, name }) => albumId === release.id || name === release.name);
  return (
    listed ?? {
      albumId: release.id,
      name: release.name,
      artist,
      image: release.coverArt?.sources?.[0]?.url,
      type: release.type,
      year: release.date?.year,
    }
  );
};

export const fetchArtist = async ({ queryKey: [, artistId] }) => {
  const { artist } = (await getJson(`/api/artistoverview?id=${artistId}`)).data;
  const { name } = artist.profile;
  const albums = toAlbums(artist.discography.albums, name);
  const popular = toAlbums(artist.discography.popularReleases, name).filter(({ type }) => type === "ALBUM");
  const topTracks = (artist.discography.topTracks?.items ?? []).map(({ uid, track }) => ({
    key: uid ?? track.id,
    id: track.id,
    name: track.name,
    albumId: idOf(track.album?.uri),
    cover: track.album?.coverArt?.sources?.[0]?.url,
    streams: Number(track.playcount) || 0,
  })).sort((a, b) => b.streams - a.streams); // Spotify orders them by recent popularity
  return {
    name,
    monthlyListeners: artist.stats.monthlyListeners ?? 0,
    followers: artist.stats.followers ?? 0,
    worldRank: artist.stats.worldRank || null, // 0 when they aren't ranked
    image: artist.visuals.avatarImage?.sources?.[0]?.url,
    photos: (artist.visuals.gallery?.items ?? []).map(({ sources }) => sources?.[0]?.url).filter(Boolean),
    banner: artist.visuals.headerImage?.sources?.[0]?.url, // Very wide
    topTracks,
    albums, // The newest 10
    popular, // Up to 20, the most popular right now first
    biggest: findBiggest(artistId, [...albums, ...popular], topTracks),
    singles: toAlbums(artist.discography.singles, name), // The newest 10
    latest: toLatest(artist.discography.latest, albums, name),
    cities: (artist.stats.topCities?.items ?? []).slice(0, 5).map((place) => ({
      name: place.city,
      country: place.country,
      listeners: place.numberOfListeners,
    })),
    tour: toTour(artist),
    albumCount: artist.discography.albums?.totalCount ?? 0,
  };
};

// Different pictures for the posters of their shows: photos first, then album covers. Their main photo is often
// in the gallery too, under another address, so it only stands in for a gallery of one or none.
export const photosFor = ({ image, photos, banner, albums }) => {
  const covers = albums.map((album) => album.image);
  const all = photos.length > 1 ? [...photos, banner, ...covers, image] : [image, banner, ...covers];
  return { banner, all: [...new Set(all.filter(Boolean))] };
};
