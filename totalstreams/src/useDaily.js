import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";

// Streams on the latest day by album or song ID, for what's trending. Without them, pages leave them out.
// `isReady` once they're in, or can't be.
export const useDailyState = () => {
  const { data, isPending } = useQuery({ queryKey: ["daily"], queryFn: () => getJson("/api/daily"), staleTime: 60 * 60 * 1000, retry: false });
  return { items: data?.items ?? {}, isReady: !isPending };
};

export default function useDaily() {
  return useDailyState().items;
}
