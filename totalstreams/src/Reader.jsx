import { useEffect, useRef, useState } from "react";
import Arrow from "./Arrow";
import StoryEpisode from "./Episode";
import { pause } from "./player";
import PlayMark from "./PlayMark";
import ReleasePanel from "./ReleasePanel";
import SaveButton from "./SaveButton";
import ShowPanel from "./ShowPanel";
import { StorySource, StoryStage, useStoryMedia } from "./StoryMedia";
import StoryMusic from "./StoryMusic";
import "./Reader.css";

const timeAgo = (date) => {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(date)) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  const days = Math.round(hours / 24);
  return hours < 24 ? `${hours}h ago` : days < 60 ? `${days}d ago` : days < 365 ? `${Math.round(days / 30)}mo ago` : `${Math.floor(days / 365)}y ago`;
};

// Where each kind of item plays.
const SOURCES = {
  youtube: {
    player: ({ id }) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`,
  },
  apple: { player: ({ url }) => url.replace("//music.", "//embed.music.") },
  podcast: { player: ({ url }) => `${url.replace("//podcasts.", "//embed.podcasts.")}&theme=light` },
};

// Opens a pop-up on this page. Still a real link, so cmd-click and the like open the original.
export const PopUpLink = ({ url, onOpen, children, ...props }) => (
  <a
    href={url}
    target="_blank"
    rel="noreferrer"
    {...props}
    onClick={(event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onOpen();
    }}
  >
    {children}
  </a>
);

export const Byline = ({ story, isNew, isYours }) => (
  <span className="np-by">
    {isYours && <><span className="np-yours">You follow</span> · </>}
    {isNew && <><span className={story.isSerious ? undefined : "txtx1"}>New</span> · </>}
    <span>{story.site}</span> · {timeAgo(story.published)}
  </span>
);

export const VideoLink = ({ video, onPlay, ...props }) => <PopUpLink url={video.url} onOpen={() => onPlay(video)} {...props} />;

const viewCount = new Intl.NumberFormat("en", { notation: "compact" });

export const VideoByline = ({ video }) => (
  <span className="np-by">
    <span>{video.show}</span> · {timeAgo(video.published)}
    {video.views && ` · ${viewCount.format(video.views)} views`}
    {video.minutes && ` · ${video.minutes} min`}
    {video.source === "podcast" && video.video && !video.video.isOther && " · on video"}
  </span>
);

export const PlayIcon = () => (
  <svg className="np-play" viewBox="0 0 48 48" aria-hidden="true">
    <path d="M19 15.5v17l14-8.5z" fill="currentColor" />
  </svg>
);

// Complex sends its photos in any width.
export const sharper = (image) => image.replace(/^(https:\/\/images\.complex\.com\/.*\bw_)1200\b/, "$11800");

// A story's photo and summary. The publications don't allow their articles inside other sites, so
// the full story is a link.
const StoryPanel = ({ item: story, isNear, isResting, onNext, onClose }) => {
  const [failed, setFailed] = useState(false); // Its photo didn't load
  const photo = failed ? null : story.image ?? story.photo;
  const media = useStoryMedia(story, isResting);
  const hasStage = photo || media.video || media.open;
  // Some descriptions are only the start of the excerpt.
  const { description, excerpt = [] } = story;
  const isStart = excerpt[0]?.startsWith(description.slice(0, 40));

  return (
    <div className={`np-story ${hasStage ? "has-photo" : ""}`}>
      {hasStage && <StoryStage {...media} photo={photo && sharper(photo)} isNear={isNear} onFail={() => setFailed(true)} />}
      <div className="np-story-words">
        <div className="np-panel-top">
          <Byline story={story} />
          <button type="button" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <div className="np-story-text">
          <p className="np-title">{story.title}</p>
          {description && !isStart && <p className="np-summary">{description}</p>}
          {excerpt.length > 0 && (
            <blockquote className="np-excerpt" cite={story.url}>
              {excerpt.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </blockquote>
          )}
        </div>
        <StorySource {...media} />
        {story.episode && <StoryEpisode episode={story.episode} isResting={isResting} />}
        <StoryMusic story={story} isResting={isResting} />
        <div className="np-story-end">
          <a href={story.url} target="_blank" rel="noreferrer"><span className="line">Read on {story.site}</span> <Arrow /></a>
          <SaveButton kind="story" item={story} look="text" />
          {onNext && <button type="button" onClick={onNext}>Next story</button>}
        </div>
      </div>
    </div>
  );
};

// Only the one in the middle has its player, so swiping on stops it.
const Player = ({ video, onLoad }) => (
  <iframe
    src={SOURCES[video.source].player(video)}
    title={video.title}
    onLoad={onLoad}
    allow="autoplay *; encrypted-media *; fullscreen; picture-in-picture"
    referrerPolicy="strict-origin-when-cross-origin"
    allowFullScreen
  />
);

// The episode to watch when it's on video, or else to listen to, with the show's last one on video a tap away.
const PodcastPanel = ({ item: episode, isNear, isResting, position, onClose }) => {
  const { video } = episode; // Saved ones from before may have it
  const [isWatching, setWatching] = useState(Boolean(video) && !video.isOther);
  const [isPlaying, setPlaying] = useState(false);
  useEffect(() => {
    if (isResting) return;
    setPlaying(false);
    setWatching(Boolean(video) && !video.isOther);
  }, [isResting, video]);
  const isYouTube = video?.site === "YouTube";
  const player = isYouTube
    ? SOURCES.youtube.player(video)
    : `https://open.spotify.com/embed/show/${video?.id}/video?theme=0`;
  const isOther = isWatching && video.isOther;

  return (
    <>
      <div className="np-panel-top">
        {isOther ? (
          <span className="np-by"><span>{episode.show}</span>{video.published && ` · ${timeAgo(video.published)}`}</span>
        ) : (
          <VideoByline video={episode} />
        )}
        <button type="button" onClick={onClose}>close ✕</button>
      </div>
      {isWatching ? (
        <div className="np-watching">
          {isPlaying && isResting ? (
            <iframe
              src={player}
              title={video.title ?? `${episode.show} on video`}
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            isNear && (
              <button type="button" aria-label={`Play ${video.title}`} onClick={() => setPlaying(true)}>
                <img src={`https://i.ytimg.com/vi/${video.id}/hq720.jpg`} alt="" onError={({ target }) => { if (!target.src.includes("hqdefault")) target.src = `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`; }} />
                <PlayMark />
              </button>
            )
          )}
        </div>
      ) : (
        <div className="np-podcast">
          {isResting ? <Player video={episode} /> : isNear && <img src={episode.image} alt="" />}
        </div>
      )}
      <p className="np-title">{isOther ? video.title ?? `${episode.show} on video` : episode.title}</p>
      {video && (
        <button
          type="button"
          className="np-source"
          onClick={() => {
            setPlaying(!isWatching);
            setWatching(!isWatching);
          }}
        >
          <span>
            <span>{isWatching ? (video.isOther ? episode.title : "Just listen") : video.title ?? `${episode.show} on video`}</span>
            <span>
              {isWatching
                ? video.isOther ? "Back to the audio" : "Without the video"
                : `${isYouTube ? "Full episode on video" : "Newest video episode"} · ${video.site}`}
            </span>
          </span>
          <span>{isWatching ? "listen" : "watch"}</span>
        </button>
      )}
      <div className="np-panel-end">
        <SaveButton kind="podcast" item={episode} look="text" />
        {position}
      </div>
    </>
  );
};

// The video from edge to edge, with everything else in one bar under it. Its still stays behind the
// player while that loads, so there's no black flash, then goes: Apple's player has see-through corners.
const VideoPanel = ({ item: video, isNear, isResting, position, onClose }) => {
  const [isLoaded, setIsLoaded] = useState(false);
  useEffect(() => {
    if (!isResting) setIsLoaded(false);
  }, [isResting]);

  return (
    <>
      <div className="np-screen">
        {isNear && !(isResting && isLoaded) && <img src={video.image} alt="" />}
        {isResting && <Player video={video} onLoad={() => setIsLoaded(true)} />}
      </div>
      <div className="np-bar">
        <div>
          <p className="np-title">{video.title}</p>
          <VideoByline video={video} />
        </div>
        <span className="np-position">{position}</span>
        <SaveButton kind="video" item={video} />
        <button type="button" aria-label="Close" onClick={onClose}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </button>
      </div>
    </>
  );
};

const KINDS = {
  stories: { Panel: StoryPanel },
  videos: { Panel: VideoPanel },
  releases: { Panel: ReleasePanel },
  shows: { Panel: ShowPanel },
  podcasts: { Panel: PodcastPanel },
};

const Chevron = ({ isNext }) => (
  <svg className="np-chevron" viewBox="0 0 16 40" aria-hidden="true">
    <path d={isNext ? "M3 3l10 17L3 37" : "M13 3L3 20l10 17"} />
  </svg>
);

// "4/16". Touch screens get arrows around it, since players keep swipes to themselves.
const Position = ({ index, count, onTurn }) => (
  <span className="np-step">
    <button type="button" aria-label="Previous" disabled={index === 0} onClick={() => onTurn(-1)}><Chevron /></button>
    <span>{index + 1}/{count}</span>
    <button type="button" aria-label="Next" disabled={index === count - 1} onClick={() => onTurn(1)}><Chevron isNext /></button>
  </span>
);

const Slide = ({ kind, item, isCurrent, onShow, onClose, ...props }) => {
  const { Panel } = KINDS[kind];
  const slide = useRef(null);
  useEffect(() => {
    if (!isCurrent) slide.current.scrollTop = 0; // Each one starts at the top
  }, [isCurrent]);

  return (
    <li ref={slide} className={isCurrent ? "is-current" : undefined} onClick={isCurrent ? undefined : onShow}>
      <article inert={isCurrent ? undefined : ""} aria-label={item.title}>
        <Panel item={item} onClose={onClose} {...props} />
      </article>
    </li>
  );
};

// Stories, videos, podcasts, releases or concerts side by side over the page, to swipe or scroll through. The arrow keys
// work too. Escape, a close button or a click beside them closes it.
export default function Reader({ kind, items: latest, first, onClose, onSee }) {
  const dialog = useRef(null);
  const strip = useRef(null);
  const [items] = useState(latest); // Kept as they were, so none move while someone reads
  const [current, setCurrent] = useState(() => items.indexOf(first));
  const [resting, setResting] = useState(current); // Where it last came to a stop
  const latestSee = useRef(onSee);
  useEffect(() => latestSee.current?.(items[resting]), [items, resting]);
  const target = useRef(current); // Where it's heading, so quick taps add up
  const settled = useRef(null);

  // Where the strip has to be for an item to sit in the middle.
  const leftOf = (index) => {
    const { children, clientWidth } = strip.current;
    return children[index].offsetLeft - (clientWidth - children[index].offsetWidth) / 2;
  };
  const show = (index) => {
    if (index < 0 || index >= items.length) return;
    target.current = index;
    const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip.current.scrollTo({ left: leftOf(index), behavior: isCalm ? "auto" : "smooth" });
  };
  const scrolled = () => {
    if (items.length < 2) return;
    const step = leftOf(1) - leftOf(0);
    const nearest = Math.max(0, Math.min(items.length - 1, Math.round((strip.current.scrollLeft - leftOf(0)) / step)));
    setCurrent(nearest);
    clearTimeout(settled.current);
    settled.current = setTimeout(() => {
      target.current = nearest;
      setResting(nearest);
    }, 150);
  };

  const latestShow = useRef(show);
  useEffect(() => {
    latestShow.current = show;
  });
  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
    document.documentElement.style.overflow = "hidden"; // The page stays put behind it
    // Opens on the one that was tapped, and stays on it when the screen changes size.
    const place = () => strip.current.scrollTo({ left: leftOf(target.current), behavior: "instant" });
    const pressed = (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      latestShow.current(target.current + step);
    };
    place();
    if (["videos", "podcasts"].includes(kind)) pause(); // Not two sounds at once
    window.addEventListener("resize", place);
    window.addEventListener("keydown", pressed);
    return () => {
      document.documentElement.style.overflow = "";
      clearTimeout(settled.current);
      window.removeEventListener("resize", place);
      window.removeEventListener("keydown", pressed);
    };
  }, [kind]);

  const glow = ["videos", "releases", "shows"].includes(kind) ? items[resting].image.replace("1600x900", "320x180") : null;
  const close = () => dialog.current.close();
  const turn = (step) => show(target.current + step);
  return (
    <dialog ref={dialog} className={`np-reader is-${kind}`} aria-label={kind} onClose={onClose}>
      {/* The picture's colors, glowing softly around it. */}
      {glow && <img key={items[resting].id} className="np-ambient" src={glow} alt="" />}
      <ul ref={strip} onScroll={scrolled} onClick={(event) => event.target === event.currentTarget && close()}>
        {items.map((item, index) => (
          <Slide
            key={item.id}
            kind={kind}
            item={item}
            onNext={index < items.length - 1 ? () => turn(1) : undefined}
            position={<Position index={index} count={items.length} onTurn={turn} />}
            isCurrent={index === current}
            isNear={Math.abs(index - current) < 3}
            isResting={index === resting}
            onShow={() => show(index)}
            onClose={close}
          />
        ))}
      </ul>
      <button type="button" className="np-turn" aria-label="Previous" disabled={current === 0} onClick={() => turn(-1)}><Chevron /></button>
      <button type="button" className="np-turn is-next" aria-label="Next" disabled={current === items.length - 1} onClick={() => turn(1)}><Chevron isNext /></button>
    </dialog>
  );
}
