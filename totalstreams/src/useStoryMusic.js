import { useQuery } from "@tanstack/react-query";
import { fetchReleases, findSongs, findTracks } from "./feed";
import { artistsIn, isRelease, isQuoting, isSure, mayName, pickMusic } from "./storyMatch";

const MOST_ARTISTS = 2;
const SOME = 50; // Songs. Apple takes a few seconds to list them all, so that's only for when these don't have it
const ALL = 200;

// What a story is about: { name, kind, artist, image, songs, page }, or null.
const findMusic = async (story) => {
  const [{ default: { artists: known } }, { ARTISTS, VIDEO_ARTISTS }] = await Promise.all([import("./similar.json"), import("./newsTopics")]);
  const artists = artistsIn(story, known, [...ARTISTS, ...VIDEO_ARTISTS]).slice(0, MOST_ARTISTS).map((artist) => ({ ...artist, id: artist.id ?? `name:${artist.name}` }));
  if (artists.length === 0) return null;
  const [songs, releases] = await Promise.all([findSongs(artists, SOME), fetchReleases(artists, ALL)]);
  let found = pickMusic(story, { artists, songs, releases });
  if (!isSure(story, found) && isQuoting(story)) found = pickMusic(story, { artists, songs: await findSongs(artists, ALL).catch(() => songs), releases });
  const idOf = ({ id }) => (known[id] ? id : undefined);

  if (found?.song) {
    const { song } = found;
    const artistId = known[song.artistId] ? song.artistId : undefined;
    return { name: song.name, kind: "Song", artist: song.artist, image: song.image, songs: [{ ...song, artistId }], page: { find: { album: song.album, song: song.name, artist: song.artist, artistId } } };
  }
  if (found) {
    const { release } = found;
    const { by, albumId } = release;
    const tracks = await findTracks(release).catch(() => []);
    return {
      name: release.name,
      kind: release.type,
      artist: release.artist,
      image: release.image.replace("640x640bb", "300x300bb"),
      songs: tracks.filter(({ preview }) => preview).map((track) => ({ ...track, artistId: idOf(by) })),
      page: albumId ? { to: `/album?id=${albumId}` } : { find: { album: release.name, artist: by.name, artistId: idOf(by) } },
    };
  }
  // Something came out that Apple doesn't list yet: the artist's page is the closest thing.
  const [artist] = artists;
  if (!isRelease(story) || !known[artist.id]) return null;
  const isMissing = !/\bvideos?\b/i.test(story.title);
  return { name: artist.name, kind: isMissing ? "New music isn’t on Apple Music yet" : "Artist", image: `https://i.scdn.co/image/${known[artist.id][1]}`, songs: [], page: { to: `/artistinfo?id=${artist.id}` } };
};

// The song or album a story is about, looked up once it's wanted, with Apple's free lookup.
export default function useStoryMusic(story, isWanted) {
  const { data } = useQuery({
    queryKey: ["storyMusic", story.url],
    queryFn: () => findMusic(story),
    enabled: isWanted && mayName(story),
    staleTime: Infinity,
    retry: false,
  });
  return data;
}
