import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";

// Streams on the latest day by album or song ID, for what's trending. Without them, pages leave them out.
export default function useDaily() {
  const { data } = useQuery({ queryKey: ["daily"], queryFn: () => getJson("/api/daily"), staleTime: 60 * 60 * 1000, retry: false });
  return data?.items ?? {};
}
