import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { songKey } from "./appleMusic";
import { findSongs } from "./feed";
import { notHeard } from "./laneHeard";
import { usePlaylists } from "./playlistStore";
import { introduce } from "./recentPlays";
import { findSimilar } from "./similarArtists";
import { inSeason, isHit, makeMix, pool } from "./songPool";
import { savedSongs } from "./taste";
import { knownArtists, savedArtists, useFollowed } from "./yourArtists";

const ARTISTS = 9;
const PER_ARTIST = 6; // From their known songs, past the biggest
const HITS = 8; // Apple lists those first
const BEST_KNOWN = 30;
const photos = new Map(knownArtists.map((artist) => [artist.id, artist]));

const shuffled = (items) => items.map((item) => [Math.random(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);

// Songs by artists close to the visitor's, who they don't follow or save yet. The artists take turns.
const findNew = async (yours, saved) => {
  const artists = await findSimilar(yours, ARTISTS);
  if (artists.length === 0) return [];
  const found = await findSongs(artists);
  const savedNames = new Set(saved.map(({ name }) => songKey(name)));
  const isNew = notHeard();
  const lists = shuffled(artists).map((artist) => {
    const hits = new Set(pool.filter((song) => song.artistId === artist.id && isHit(song)).map(({ name }) => songKey(name)));
    const own = found.filter((song) => song.artistId === artist.id && !hits.has(songKey(song.name)));
    const lesser = own.length >= HITS + PER_ARTIST ? own.slice(HITS, BEST_KNOWN) : own;
    const theirs = [...pool.filter((song) => song.artistId === artist.id && !isHit(song)), ...lesser];
    const once = [...new Map(theirs.reverse().map((song) => [songKey(song.name), song])).values()].filter(({ name }) => !savedNames.has(songKey(name)));
    const left = once.filter((song) => isNew(song) && inSeason(song));
    const like = artist.like.slice(0, 2).join(" and ");
    return shuffled(left.length > 0 ? left : once).slice(0, PER_ARTIST).map((song) => ({ ...song, by: { id: artist.id, name: artist.name, image: artist.image }, reason: `Because you like ${like}` }));
  });
  return Array.from({ length: PER_ARTIST }, (_, round) => lists.flatMap((list) => list[round] ?? [])).flat();
};

// What Discover plays: { songs, isPersonal }. Popular songs by artists who are new to the visitor, until the
// ones picked for them are in. `isTouched` keeps the songs as they are once the visitor has used them.
export default function useDiscoverMix(isTouched) {
  const { playlists } = usePlaylists();
  const followed = useFollowed();
  const saved = savedSongs(playlists);
  const yours = [...new Map([...followed, ...savedArtists(saved).filter(({ id }) => id)].map((artist) => [artist.id, artist])).values()];
  const [mix, setMix] = useState(() => ({
    songs: makeMix(playlists, new Set(yours.map(({ id }) => id)), notHeard()).map((song) => ({ ...song, by: photos.get(song.artistId) })),
    isPersonal: false,
  }));
  const { data } = useQuery({
    queryKey: ["discoverMix", yours.map(({ id }) => id).sort().join()],
    queryFn: () => findNew(yours, saved),
    enabled: yours.length > 0 && !mix.isPersonal,
    staleTime: 10 * 60 * 1000,
  });
  useEffect(() => {
    if (!data?.length || mix.isPersonal || isTouched) return;
    introduce(data);
    setMix({ songs: data, isPersonal: true });
  }, [data, mix.isPersonal, isTouched]);
  return { ...mix, hasArtists: yours.length > 0 };
}
