import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import { introduce } from "./recentPlays";
import { toSong } from "./songPool";

const fetchYears = async () => {
  const { updated, years } = await getJson("/years.json");
  introduce(Object.values(years).flatMap(({ songs }) => songs).map(toSong).filter(({ preview }) => preview));
  return { years, updated, day: new Date(`${updated}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) };
};

// The biggest US songs of every year since 1960, with how much each is played now (see scripts/songs-of-years.mjs).
export default function useYears(isWanted) {
  return useQuery({ queryKey: ["years"], queryFn: fetchYears, enabled: isWanted, staleTime: Infinity }).data;
}
