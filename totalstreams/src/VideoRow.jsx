import { useRef, useState } from "react";
import ArtistLinks from "./ArtistLinks";
import Reader, { PlayIcon, VideoLink } from "./Reader";
import SaveButton from "./SaveButton";
import "./Home.css";

// A row of videos to scroll sideways. They open in the pop-up, to swipe through. Without `videos`
// it shows empty cards. `children` go above the row.
export default function VideoRow({ title, videos, onPlay, children }) {
  const [playing, setPlaying] = useState(null);
  const play = (video) => {
    onPlay?.();
    setPlaying(video);
  };
  const row = useRef(null);
  const scroll = (direction) => row.current.scrollBy({ left: direction * row.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="hp-section">
      <div className="hp-heading">
        <h2>{title}</h2>
        <div className="hp-arrows">
          <button type="button" aria-label="Scroll videos back" onClick={() => scroll(-1)}>←</button>
          <button type="button" aria-label="Scroll videos forward" onClick={() => scroll(1)}>→</button>
        </div>
      </div>
      {children}
      {/* A new list starts at its beginning. */}
      <div className="hp-row hp-videos" ref={row} key={videos?.[0]?.id}>
        {videos
          ? videos.map((video) => (
              <div key={video.id} className="hp-card">
                <span className="hp-video">
                  <img src={video.image.replace("1600x900", "800x450")} alt="" width="800" height="450" loading="lazy" decoding="async" />
                  <PlayIcon />
                </span>
                <VideoLink video={video} onPlay={play} className="hp-name ap-open"><span className="line">{video.name}</span></VideoLink>
                {video.views ? (
                  <span className="ap-streams">{video.views.toLocaleString("en-US")} views</span>
                ) : (
                  <ArtistLinks className="hp-by" artists={video.artists} name={video.artist} />
                )}
                <SaveButton kind="video" item={video} look="glass" />
              </div>
            ))
          : [1, 2, 3, 4].map((card) => (
              <span key={card} className="hp-card">
                <span className="hp-video" />
                <span className="hp-name">&nbsp;</span>
              </span>
            ))}
      </div>
      {playing && <Reader kind="videos" items={videos} first={playing} onClose={() => setPlaying(null)} />}
    </section>
  );
}
