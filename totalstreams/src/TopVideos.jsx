import ArtistLinks from "./ArtistLinks";
import { VideoLink } from "./Reader";

// Trending music videos with their views, like the most streamed songs.
export default function TopVideos({ videos, onPlay }) {
  return (
    <ol style={{ "--rows": Math.ceil(videos.length / 2) }}>
      {videos.map((video, index) => (
        <li key={video.id} className="ap-track">
          <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>
          <div className="ap-row">
            <img className="hp-thumb" src={video.image.replace("hq720", "mqdefault")} alt="" width="71" height="40" loading="lazy" decoding="async" />
            <span className="ap-name">
              <VideoLink video={video} onPlay={onPlay} className="ap-open line">{video.name}</VideoLink>
              <ArtistLinks artists={video.artists} name={video.artist} />
            </span>
            <span className="ap-streams">{video.views.toLocaleString("en-US")}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
