import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import { rotate, useTurn } from "./rotation";
import useNear from "./useNear";
import VideoRow from "./VideoRow";
import { withPicture } from "./youtube";

const BEST = 5; // They stay in front, in turns

// From the artists' and shows' own channels on YouTube, the biggest of the last weeks first.
const fetchVideos = async () => {
  const { videos } = await getJson("/api/videos");
  const all = await Promise.all(videos.map(withPicture));
  return all.map((video) => ({ ...video, name: video.title }));
};
const fetchMusicVideos = async () => (await getJson("/api/musicvideos")).genres;

// Every video on Culture in one place: what just came out, then the charts by genre.
export default function Watch({ onPlay }) {
  const turn = useTurn();
  const [near, isNear] = useNear("watch");
  const options = { enabled: isNear, retry: 1 };
  const fresh = useQuery({ queryKey: ["videos"], queryFn: fetchVideos, staleTime: 10 * 60 * 1000, ...options });
  const charts = useQuery({ queryKey: ["musicvideos"], queryFn: fetchMusicVideos, staleTime: 60 * 60 * 1000, ...options });
  const [chosen, setChosen] = useState("Just out");
  if (fresh.isError && charts.isError) return null;

  const latest = fresh.data?.length > 0 ? [{ name: "Just out", videos: [...rotate(fresh.data.slice(0, BEST), turn), ...fresh.data.slice(BEST)] }] : [];
  const genres = (charts.data ?? []).map(({ name, videos }) => ({ name: name === "All" ? "Top" : name, videos: rotate(videos, turn) }));
  const lists = fresh.isPending ? [] : [...latest, ...genres];
  const { name, videos } = lists.find((list) => list.name === chosen) ?? lists[0] ?? {};
  return (
    <div ref={near} className="np-watching-now">
      <VideoRow title="Watch" videos={videos} onPlay={onPlay}>
        <div className="hp-genres" role="group" aria-label="Which videos">
          {lists.map((list) => (
            <button key={list.name} type="button" aria-pressed={list.name === name} onClick={() => setChosen(list.name)}>{list.name}</button>
          ))}
        </div>
      </VideoRow>
    </div>
  );
}
