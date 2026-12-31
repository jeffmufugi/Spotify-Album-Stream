import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Arrow from "./Arrow";
import { pause, usePlayer } from "./player";
import PlayMark from "./PlayMark";
import { findThumbnail } from "./youtube";

// The real thing behind a story, which the news function finds in its article (see api/_media.js):
// { video, post, page }. Nothing from YouTube, X or Instagram plays until it's asked for.
const PLAYERS = {
  YouTube: ({ id }) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`,
  X: ({ id }) => `https://platform.twitter.com/embed/Tweet.html?${new URLSearchParams({ id, dnt: "true", theme: "light" })}`,
  Instagram: ({ kind, id }) => `https://www.instagram.com/${kind}/${id}/embed/`,
};

// Some people don't let other sites show their posts. Instagram's player only says "MOUNTED" when it can.
const WAIT = 3000;
const Post = ({ post, hide, onRefused }) => {
  const frame = useRef(null);
  const isShown = useRef(post.site !== "Instagram");
  const timer = useRef(null);
  useEffect(() => {
    // On phones it opens above the button that was tapped.
    frame.current.closest("li")?.scrollTo({ top: 0, behavior: "smooth" });
    const listen = ({ source, data }) => {
      if (source === frame.current?.contentWindow && String(data).includes('"MOUNTED"')) isShown.current = true;
    };
    window.addEventListener("message", listen);
    return () => {
      window.removeEventListener("message", listen);
      clearTimeout(timer.current);
    };
  }, []);
  const check = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => !isShown.current && onRefused(), WAIT);
  };
  return (
    <>
      <iframe ref={frame} src={PLAYERS[post.site](post)} title={`The post on ${post.site}`} onLoad={check} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
      <div className="np-post-end">
        <button type="button" onClick={hide}>Back to the story</button>
      </div>
    </>
  );
};

// What's open in the picture's place, if anything. It closes when the story is swiped away or a song starts.
export const useStoryMedia = ({ media }, isResting) => {
  const [open, setOpen] = useState(null);
  const [isRefused, setRefused] = useState(false);
  const { isPlaying } = usePlayer();
  useEffect(() => {
    if (!isResting || isPlaying) setOpen(null);
  }, [isResting, isPlaying]);
  const video = media?.video && { site: "YouTube", ...media.video };
  const show = (item) => {
    pause(); // Not two sounds at once
    setOpen(item);
  };
  const refuse = () => {
    setRefused(true);
    setOpen(null);
  };
  const post = video ? null : media?.post;
  const canOpen = Boolean(post) && !isRefused;
  return { open, show, hide: () => setOpen(null), refuse, video, post, canOpen, page: media?.page };
};

// The picture's side of the pop-up: the photo, or the video's still with a way to play it.
export const StoryStage = ({ photo, isNear, onFail, open, show, hide, refuse, video }) => {
  const { data: still } = useQuery({ queryKey: ["still", video?.id], queryFn: () => findThumbnail(video.id), enabled: Boolean(video) && isNear, staleTime: Infinity });
  // YouTube's small ones have black bars, so the story's own photo is better than those.
  const picture = still?.includes("maxres") ? still : photo ?? still;
  if (open) {
    return (
      <div className={`np-story-photo is-open is-${open.site.toLowerCase()} ${open.site === "X" && !open.hasMedia && open.text.length < 90 ? "is-words" : ""}`}>
        {open.site === "YouTube" ? (
          <iframe src={PLAYERS.YouTube(open)} title={open.title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
        ) : (
          <Post post={open} hide={hide} onRefused={refuse} />
        )}
      </div>
    );
  }
  return (
    <div className="np-story-photo">
      {isNear && picture && <img src={picture} alt="" referrerPolicy="no-referrer" onError={picture === photo ? onFail : undefined} />}
      {video && (
        <button type="button" className="np-watch" aria-label={`Play ${video.title}`} onClick={() => show(video)}>
          <PlayMark />
          <span>{video.title.trim()}</span>
        </button>
      )}
    </div>
  );
};

// Under the words: the page it's about, such as a casting call, or else the post.
export const StorySource = ({ post, canOpen, page, open, show, hide }) => {
  if (page && (page.label || !post)) {
    return (
      <a className="np-source" href={page.url} target="_blank" rel="noreferrer">
        <span><span>{page.label ?? "See it for yourself"}</span><span>{page.site}</span></span>
        <Arrow />
      </a>
    );
  }
  if (!post) return null;
  const isOpen = open?.id === post.id;
  const words = (
    <span>
      <span>{post.text ? `“${post.text}”` : "See the post"}</span>
      <span>{post.by ? `${post.by} on ${post.site}` : `On ${post.site}`}</span>
    </span>
  );
  if (!canOpen) return <a className="np-source" href={post.url} target="_blank" rel="noreferrer">{words}<Arrow /></a>;
  return (
    <button type="button" className="np-source" aria-expanded={isOpen} onClick={() => (isOpen ? hide() : show(post))}>
      {words}
      <span>{isOpen ? "close" : "view"}</span>
    </button>
  );
};
