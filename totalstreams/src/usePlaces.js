import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import { mix, topSongs, trendingSongs } from "./charts.json";
import { introduce } from "./recentPlays";
import { toSong } from "./songPool";

const known = new Map([...mix, ...topSongs, ...trendingSongs].map((song) => [song.id, song]));

const fetchPlaces = async () => {
  const { places } = await getJson("/api/places");
  for (const place of Object.values(places)) {
    // A song's own total and album, when the weekly charts have them.
    place.songs = place.songs.map((song) => ({ ...song, streams: known.get(song.id)?.streams ?? 0, albumId: known.get(song.id)?.albumId }));
    introduce(place.songs.map(toSong));
  }
  return places;
};

export const dayLabel = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// Spotify's top songs of the latest day, by place: { global: { date, songs }, us }. Fetched once `isWanted`.
export default function usePlaces(isWanted) {
  return useQuery({ queryKey: ["places"], queryFn: fetchPlaces, enabled: isWanted, staleTime: 60 * 60 * 1000, retry: 1 });
}
