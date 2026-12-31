import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import { rotate, useTurn } from "./rotation";
import useNear from "./useNear";
import VideoRow from "./VideoRow";

const fetchMusicVideos = async () => (await getJson("/api/musicvideos")).genres;

// Music videos by genre, on Culture.
export default function MusicVideos() {
  const turn = useTurn();
  const [near, isNear] = useNear("music-videos");
  const { data: genres, isError } = useQuery({
    queryKey: ["musicvideos"],
    queryFn: fetchMusicVideos,
    enabled: isNear,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  const [chosen, setChosen] = useState("All");
  if (isError) return null;

  const { name, videos } = genres?.find((genre) => genre.name === chosen) ?? genres?.[0] ?? {};
  return (
    <div ref={near}>
      <VideoRow title="Music videos:" videos={rotate(videos, turn)}>
        <div className="hp-genres" role="group" aria-label="Genre">
          {genres?.map((genre) => (
            <button key={genre.name} type="button" aria-pressed={genre.name === name} onClick={() => setChosen(genre.name)}>
              {genre.name}
            </button>
          ))}
        </div>
      </VideoRow>
    </div>
  );
}
