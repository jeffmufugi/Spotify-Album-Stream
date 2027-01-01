import { useEffect, useState } from "react";
import { countCulture } from "./count";
import { pause, usePlayer } from "./player";
import "./Episode.css";

// Whether an episode is open. It closes when a song starts, when `isResting` ends, or when it's another one.
export const useEpisode = (isResting = true, url = null) => {
  const [isOpen, setOpen] = useState(false);
  const { isPlaying } = usePlayer();
  useEffect(() => {
    if (!isResting || isPlaying) setOpen(false);
  }, [isResting, isPlaying]);
  useEffect(() => setOpen(false), [url]);
  const toggle = () => {
    if (!isOpen) {
      pause(); // Not two sounds at once
      countCulture("podcast");
    }
    setOpen(!isOpen);
  };
  return { isOpen, toggle };
};

// Apple's own player for it.
export const EpisodePlayer = ({ episode }) => (
  <iframe
    className="ep-player"
    src={`${episode.url.replace("//podcasts.", "//embed.podcasts.")}&theme=light`}
    title={`${episode.title}, on ${episode.show}`}
    allow="autoplay *; encrypted-media *"
    referrerPolicy="strict-origin-when-cross-origin"
  />
);

// Under a story: an episode about the same artist, to hear right there. The news function finds it (see api/_podcasts.js).
export default function StoryEpisode({ episode, isResting }) {
  const { isOpen, toggle } = useEpisode(isResting);
  return (
    <>
      <button type="button" className="np-source" aria-expanded={isOpen} onClick={toggle}>
        <span>
          <span>{episode.title}</span>
          <span>{[episode.show, episode.minutes && `${episode.minutes} min`].filter(Boolean).join(" · ")}</span>
        </span>
        <span>{isOpen ? "close" : "listen"}</span>
      </button>
      {isOpen && <EpisodePlayer episode={episode} />}
    </>
  );
}
