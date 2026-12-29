import { useQuery } from "@tanstack/react-query";
import { fetchAppleSongs } from "./appleMusic";

// An artist's songs on Apple Music. Every part of a page that asks for the same ones shares one lookup.
export default function useAppleSongs(artist, tracks) {
  return useQuery({
    queryKey: ["appleSongs", artist, tracks.map(({ id }) => id)],
    queryFn: () => fetchAppleSongs({ artist, tracks }),
    enabled: tracks.length > 0,
    staleTime: Infinity,
    retry: 1,
  });
}
