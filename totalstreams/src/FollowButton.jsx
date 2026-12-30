import { useEffect, useRef, useState } from "react";
import { toggleFollow, useFollowed } from "./yourArtists";
import "./FollowButton.css";

// Follows an artist, for the visitor's own page. The site's colors run through it once per page load,
// when it is first on screen (on phones it starts below the fold), then it looks like its neighbors.
// Both labels are always there, so the button keeps its width as one slides out for the other.
export default function FollowButton({ artist }) {
  const isFollowed = useFollowed().some(({ id }) => id === artist.id);
  const button = useRef(null);
  const [isSeen, setSeen] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { threshold: 1 }
    );
    observer.observe(button.current);
    return () => observer.disconnect();
  }, []);

  return (
    <button
      ref={button}
      type="button"
      className={`fb ${isSeen ? "is-seen" : ""}`}
      aria-pressed={isFollowed}
      aria-label={`Follow ${artist.name}`}
      onClick={() => toggleFollow(artist)}
    >
      <span className="fb-label" aria-hidden="true">+ follow</span>
      <span className="fb-label" aria-hidden="true">following</span>
    </button>
  );
}
