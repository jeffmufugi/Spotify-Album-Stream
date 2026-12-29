import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import ArtistLinks from "./ArtistLinks";
import Reader, { VideoLink } from "./Reader";
import useNear from "./useNear";
import { withoutGuests } from "./youtube";

const fetchTrending = async () =>
  (await getJson("/api/trendingvideos")).videos.map((video) => ({
    ...video,
    name: withoutGuests(video.name).replace(/\s*[([]from .*$/i, ""), // Short enough for a list
    source: "youtube",
    show: "YouTube",
    url: `https://www.youtube.com/watch?v=${video.id}`,
    image: `https://i.ytimg.com/vi/${video.id}/hq720.jpg`,
  }));

// Trending music videos with their views, like the most streamed songs. They open in the pop-up,
// to swipe through. `onOpen` lets the page stop its music.
export default function TopVideos({ onOpen }) {
  const [near, isNear] = useNear("top-videos");
  const { data: videos } = useQuery({
    queryKey: ["trendingvideos"],
    queryFn: fetchTrending,
    enabled: isNear,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  const [playing, setPlaying] = useState(null);
  const play = (video) => {
    onOpen();
    setPlaying(video);
  };

  return (
    <div ref={near}>
      {videos && (
        <section className="hp-section ap-tracks hp-songs">
          <h2>Trending music videos:</h2>
          <p className="ap-hint">Views on YouTube</p>
          <ol style={{ "--rows": Math.ceil(videos.length / 2) }}>
            {videos.map((video, index) => (
              <li key={video.id} className="ap-track">
                <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>
                <div className="ap-row">
                  <img className="hp-thumb" src={video.image.replace("hq720", "mqdefault")} alt="" width="71" height="40" loading="lazy" decoding="async" />
                  <span className="ap-name">
                    <VideoLink video={video} onPlay={play} className="ap-open line">{video.name}</VideoLink>
                    <ArtistLinks artists={video.artists} name={video.artist} />
                  </span>
                  <span className="ap-streams">{video.views.toLocaleString("en-US")}</span>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
      {playing && <Reader kind="videos" items={videos} first={playing} onClose={() => setPlaying(null)} />}
    </div>
  );
}
