import { getJson } from "./api";
import { withoutGuests } from "./youtube";

// Trending music videos with their views, for Discover's charts.
export const trendingVideos = {
  queryKey: ["trendingvideos"],
  queryFn: async () =>
    (await getJson("/api/trendingvideos")).videos.map((video) => ({
      ...video,
      name: withoutGuests(video.name).replace(/\s*[([]from .*$/i, ""), // Short enough for a list
      source: "youtube",
      show: "YouTube",
      url: `https://www.youtube.com/watch?v=${video.id}`,
      image: `https://i.ytimg.com/vi/${video.id}/hq720.jpg`,
    })),
  staleTime: 60 * 60 * 1000,
  retry: 1,
};
