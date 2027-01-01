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

// Some people don't let other sites show their posts, and Instagram then says the link is broken. Its player
// only says "MOUNTED" when it can show one, so until then it stays hidden and the story's photo stays up.
const WAIT = 3000; // After it loaded
const LONGEST = 10000;
const refused = new Set(); // Posts it said no to, so nobody has to wait for them twice
const Post = ({ post, isReady, hide, onReady, onRefused, back = "Back to the story" }) => {
  const frame = useRef(null);
  const timer = useRef(null);
  const calls = useRef({});
  calls.current = { onReady, onRefused };
  const refuseIn = (time) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => calls.current.onRefused(), time);
  };
  useEffect(() => {
    if (isReady) {
      clearTimeout(timer.current);
      // On phones it opens above the button that was tapped.
      frame.current.closest("li")?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    refuseIn(LONGEST);
    const listen = ({ source, data }) => {
      if (source === frame.current?.contentWindow && String(data).includes('"MOUNTED"')) calls.current.onReady();
    };
    window.addEventListener("message", listen);
    return () => {
      window.removeEventListener("message", listen);
      clearTimeout(timer.current);
    };
  }, [isReady]);
  return (
    <>
      <iframe ref={frame} src={PLAYERS[post.site](post)} title={`The post on ${post.site}`} className={isReady ? "" : "is-waiting"} onLoad={() => !isReady && refuseIn(WAIT)} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
      {isReady && (
        <div className="np-post-end">
          <button type="button" onClick={hide}>{back}</button>
        </div>
      )}
    </>
  );
};

// What's open in the picture's place, if anything. It closes when the story is swiped away or a song starts.
export const useStoryMedia = ({ media }, isResting) => {
  const [open, setOpen] = useState(null);
  const [isReady, setReady] = useState(false); // Whether what's open can be shown
  const { isPlaying } = usePlayer();
  useEffect(() => {
    if (!isResting || isPlaying) setOpen(null);
  }, [isResting, isPlaying]);
  const video = media?.video && { site: "YouTube", ...media.video };
  const show = (item) => {
    pause(); // Not two sounds at once
    setReady(item.site !== "Instagram");
    setOpen(item);
  };
  const refuse = () => {
    refused.add(open.id);
    setOpen(null);
  };
  const post = video ? null : media?.post;
  const canOpen = Boolean(post) && !refused.has(post.id);
  return { open, isReady, ready: () => setReady(true), show, hide: () => setOpen(null), refuse, video, post, canOpen, page: media?.page };
};

const Player = ({ open, ...props }) =>
  open.site === "YouTube" ? (
    <iframe src={PLAYERS.YouTube(open)} title={open.title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
  ) : (
    <Post post={open} {...props} />
  );

// Over a whole picture: says there's a post behind it, and opens it with a tap anywhere. One that can't show here is a link.
const See = ({ item, canOpen = true, isOpening, show }) => {
  const isVideo = item.site === "YouTube" || item.kind === "reel";
  if (isOpening) return <span className="np-see" role="status"><span className="np-see-label">Opening…</span></span>;
  const words = (
    <span className="np-see-label">
      {isVideo && <PlayMark />}
      <span>{!canOpen ? `${isVideo ? "Watch" : "See"} it on ${item.site}` : item.site === "YouTube" ? "Watch the video" : item.site === "X" ? "See the post on X" : `${isVideo ? "Watch" : "See"} the ${item.site} post`}</span>
      {!canOpen && <Arrow />}
    </span>
  );
  if (!canOpen) return <a className="np-see" href={item.url} target="_blank" rel="noreferrer">{words}</a>;
  return <button type="button" className="np-see" onClick={() => show(item)}>{words}</button>;
};

// On the big picture of the Culture page: the video or post behind the story, which opens right there.
// `onOpen` hears whether it's open.
export const PictureMedia = ({ story, onOpen }) => {
  const { open, isReady, ready, show, hide, refuse, video, post, canOpen } = useStoryMedia(story, true);
  const isOpen = Boolean(open);
  useEffect(() => {
    onOpen(isOpen);
    return () => onOpen(false);
  }, [isOpen, onOpen]);
  const item = video || post;
  return (
    <>
      {open && (
        <div className={`np-in-picture is-${open.site.toLowerCase()} ${isReady ? "" : "is-opening"}`}>
          <Player open={open} isReady={isReady} hide={hide} onReady={ready} onRefused={refuse} back="Back to the picture" />
          {open.site === "YouTube" && <button type="button" className="np-in-close" aria-label="Close the video" onClick={hide}>✕</button>}
        </div>
      )}
      {item && !(open && isReady) && <See item={item} canOpen={Boolean(video) || canOpen} isOpening={Boolean(open)} show={show} />}
    </>
  );
};

// The picture's side of the pop-up: the photo, or the video's still with a way to play it.
export const StoryStage = ({ photo, isNear, onFail, open, isReady, ready, show, hide, refuse, video, post, canOpen }) => {
  const { data: still } = useQuery({ queryKey: ["still", video?.id], queryFn: () => findThumbnail(video.id), enabled: Boolean(video) && isNear, staleTime: Infinity });
  // YouTube's small ones have black bars, so the story's own photo is better than those.
  const picture = still?.includes("maxres") ? still : photo ?? still;
  const isShown = Boolean(open) && isReady;
  const look = isShown && `is-open is-${open.site.toLowerCase()} ${open.site === "X" && !open.hasMedia && open.text.length < 90 ? "is-words" : ""}`;
  return (
    <div className={`np-story-photo ${look || ""}`}>
      {open && <Player open={open} isReady={isReady} hide={hide} onReady={ready} onRefused={refuse} />}
      {!isShown && isNear && picture && <img src={picture} alt="" referrerPolicy="no-referrer" onError={picture === photo ? onFail : undefined} />}
      {video && !open && (
        <button type="button" className="np-watch" aria-label={`Play ${video.title}`} onClick={() => show(video)}>
          <PlayMark />
          <span>{video.title.trim()}</span>
        </button>
      )}
      {post && picture && !isShown && <See item={post} canOpen={canOpen} isOpening={Boolean(open)} show={show} />}
    </div>
  );
};

// Under the words: the page it's about, such as a casting call, or else the post.
export const StorySource = ({ post, canOpen, page, open, isReady, show, hide }) => {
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
  if (!canOpen) {
    return (
      <a className="np-source" href={post.url} target="_blank" rel="noreferrer">
        <span><span>See it on {post.site}</span><span>It can’t play here</span></span>
        <Arrow />
      </a>
    );
  }
  const words = (
    <span>
      <span>{post.text ? `“${post.text}”` : "See the post"}</span>
      <span>{post.by ? `${post.by} on ${post.site}` : `On ${post.site}`}</span>
    </span>
  );
  return (
    <button type="button" className="np-source" aria-expanded={isOpen} onClick={() => (isOpen ? hide() : show(post))}>
      {words}
      <span>{!isOpen ? "view" : isReady ? "close" : "opening…"}</span>
    </button>
  );
};
