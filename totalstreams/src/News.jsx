import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import Arrow from "./Arrow";
import MenuBar from "./Menu";
import "./AlbumPage.css";
import "./Home.css";
import "./News.css";

const FEATURED = 3; // The big story and the two beside it
const ROW = 4; // Cards across under them

const timeAgo = (date) => {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(date)) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
};

const fetchNews = async () => (await getJson("/api/news")).stories;

// YouTube's sharpest thumbnail. It answers with a tiny grey picture when a video has none.
const findThumbnail = (id) =>
  new Promise((resolve) => {
    const url = (size) => `https://i.ytimg.com/vi/${id}/${size}.jpg`;
    const fallback = () => resolve(url("hqdefault"));
    const picture = new Image();
    picture.onload = () => (picture.naturalWidth > 200 ? resolve(picture.src) : fallback());
    picture.onerror = fallback;
    setTimeout(fallback, 3000);
    picture.src = url("maxresdefault");
  });

const fetchVideos = async () => {
  const { slides, videos } = await getJson("/api/videos");
  const all = await Promise.all(
    videos.map(async (video) =>
      video.source === "youtube"
        ? { ...video, url: `https://www.youtube.com/watch?v=${video.id}`, image: await findThumbnail(video.id) }
        : video
    )
  );
  return { videos: all, slides: slides.map((id) => all.find((video) => video.id === id)) };
};

const fetchPodcasts = async () => (await getJson("/api/podcasts")).episodes;

// Where each kind of item plays, and what its link is called.
const SOURCES = {
  youtube: {
    name: "YouTube",
    player: ({ id }) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`,
  },
  apple: { name: "Apple Music", player: ({ url }) => url.replace("//music.", "//embed.music.") },
  podcast: { name: "Apple Podcasts", player: ({ url }) => `${url.replace("//podcasts.", "//embed.podcasts.")}&theme=light` },
};

const StoryLink = ({ story, children, ...props }) => (
  <a href={story.url} target="_blank" rel="noreferrer" {...props}>
    {children}
  </a>
);

const Byline = ({ story }) => (
  <span className="np-by">
    <span>{story.site}</span> · {timeAgo(story.published)}
  </span>
);

// Opens the pop-up player. Still a real link, so cmd-click and the like open the original.
const VideoLink = ({ video, onPlay, children, ...props }) => (
  <a
    href={video.url}
    target="_blank"
    rel="noreferrer"
    {...props}
    onClick={(event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onPlay(video);
    }}
  >
    {children}
  </a>
);

const viewCount = new Intl.NumberFormat("en", { notation: "compact" });

const VideoByline = ({ video }) => (
  <span className="np-by">
    <span>{video.show}</span> · {timeAgo(video.published)}
    {video.views && ` · ${viewCount.format(video.views)} views`}
    {video.minutes && ` · ${video.minutes} min`}
  </span>
);

const PlayIcon = () => (
  <svg className="np-play" viewBox="0 0 48 48" aria-hidden="true">
    <path d="M19 15.5v17l14-8.5z" fill="currentColor" />
  </svg>
);

// The video or podcast over the page. Escape, the close button or a click beside it closes it.
const Player = ({ video, onClose }) => {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
    document.documentElement.style.overflow = "hidden"; // The page stays put behind it
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className={`np-player is-${video.source}`}
      aria-label={video.title}
      onClose={onClose}
      onClick={({ target, currentTarget }) => target === currentTarget && currentTarget.close()}
    >
      <div>
        <div className="np-player-top">
          <VideoByline video={video} />
          <button type="button" onClick={() => dialog.current.close()}>close ✕</button>
        </div>
        <iframe
          src={SOURCES[video.source].player(video)}
          title={video.title}
          allow="autoplay *; encrypted-media *; fullscreen; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
        <p className="np-title">{video.title}</p>
        <a className="np-more" href={video.url} target="_blank" rel="noreferrer">
          open on {SOURCES[video.source].name} <Arrow />
        </a>
      </div>
    </dialog>
  );
};

// The home page's slideshow, with videos. It waits while one is playing.
const Slideshow = ({ slides, paused, onPlay }) => {
  // The last picture stays underneath while the next one slides over it.
  const [{ current, last }, setSlide] = useState({ current: 0, last: 0 });
  const show = (index) => setSlide((slide) => ({ current: index, last: slide.current }));
  const video = slides[current];

  useEffect(() => {
    if (slides.length < 2 || paused) return;
    const advance = setTimeout(() => show((current + 1) % slides.length), 10000);
    return () => clearTimeout(advance);
  }, [current, slides.length, paused]);

  return (
    <div className="ap-main hp-hero np-hero">
      <div className="ap-info">
        <div key={video.id} className="hp-current">
          <p className="ap-kind">
            <span className="txtx1 is-plain">Big right now</span> {current + 1}/{slides.length}
          </p>
          <h2 className={`ap-title ${video.title.length > 60 ? "is-long" : "is-medium"}`}>{video.title}</h2>
          <VideoByline video={video} />
          <div className="ap-links">
            <VideoLink video={video} onPlay={onPlay}>
              <span>watch the video</span>
              <Arrow />
            </VideoLink>
          </div>
        </div>

        {slides.length > 1 && (
          <section className="hp-next">
            <div key={current} className="hp-progress" style={paused ? { animation: "none" } : undefined} />
            <h2>Up next:</h2>
            <ol>
              {[1, 2, 3].slice(0, slides.length - 1).map((step) => {
                const index = (current + step) % slides.length;
                const item = slides[index];
                return (
                  <li key={item.id}>
                    <button type="button" onClick={() => show(index)}>
                      <img src={item.image} alt="" width="60" height="60" />
                      <span>
                        <span className="hp-name">{item.title}</span>
                        <VideoByline video={item} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </div>

      <div className="ap-cover">
        <VideoLink video={video} onPlay={onPlay} className="hp-slides" aria-label={video.title}>
          <img src={slides[last].image} alt="" />
          <img key={video.id} className="hp-slide" src={video.image} alt="" />
          <PlayIcon />
        </VideoLink>
      </div>
    </div>
  );
};

// Headlines gliding by in big type. The second copy makes the loop seamless.
const Ticker = ({ stories }) => (
  <div className="np-ticker" aria-hidden="true">
    <div style={{ animationDuration: `${stories.length * 9}s` }}>
      {[0, 1].map((copy) => (
        <p key={copy}>
          {stories.map((story) => (
            <span key={story.id}>
              {story.title} <span className="txtx1 is-plain">/</span>
            </span>
          ))}
        </p>
      ))}
    </div>
  </div>
);

const SectionHeading = ({ title, count, children }) => (
  <div className="np-top">
    <h2>{title}</h2>
    {children}
    <span>{String(count).padStart(2, "0")}</span>
  </div>
);

// Complex sends its photos in any width.
const sharper = (image) => image.replace(/^(https:\/\/images\.complex\.com\/.*\bw_)1200\b/, "$11800");

const StoryCard = ({ story, isLead, onFail }) => (
  <li className={isLead ? "is-lead" : undefined}>
    <StoryLink story={story}>
      <span className="np-picture">
        <img
          src={isLead ? sharper(story.image) : story.image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={({ currentTarget }) => currentTarget.naturalWidth < 50 && onFail()}
          onError={onFail}
        />
      </span>
      <Byline story={story} />
      <span className="np-title">{story.title}</span>
      {story.description && <span className="np-deck">{story.description}</span>}
      {isLead && <span className="np-more">read the story <Arrow /></span>}
    </StoryLink>
  </li>
);

const VideoCard = ({ video, onPlay }) => (
  <li>
    <VideoLink video={video} onPlay={onPlay}>
      <VideoByline video={video} />
      <span className="np-picture">
        <img src={video.image} alt="" loading="lazy" />
        <PlayIcon />
      </span>
      <span className="np-title">{video.title}</span>
      <span className="np-more">watch <Arrow /></span>
    </VideoLink>
  </li>
);

const PodcastCard = ({ episode, onPlay }) => (
  <li>
    <VideoLink video={episode} onPlay={onPlay}>
      <span className="np-picture">
        <img src={episode.image} alt="" loading="lazy" />
        <PlayIcon />
      </span>
      <VideoByline video={episode} />
      <span className="np-title">{episode.title}</span>
    </VideoLink>
  </li>
);

// A row of cards to scroll sideways.
const Row = ({ title, className, count, children }) => {
  const row = useRef(null);
  const scroll = (direction) =>
    row.current.scrollBy({ left: direction * row.current.clientWidth * 0.75, behavior: "smooth" });
  return (
    <section className="np-section">
      <SectionHeading title={title} count={count}>
        <div className="hp-arrows">
          <button type="button" aria-label={`Scroll ${title} back`} onClick={() => scroll(-1)}>←</button>
          <button type="button" aria-label={`Scroll ${title} forward`} onClick={() => scroll(1)}>→</button>
        </div>
      </SectionHeading>
      <ul className={`np-grid np-row ${className}`} ref={row}>
        {children}
      </ul>
    </section>
  );
};

export default function NewsPage() {
  const news = useQuery({ queryKey: ["news"], queryFn: fetchNews, staleTime: 10 * 60 * 1000 });
  const watch = useQuery({ queryKey: ["videos"], queryFn: fetchVideos, staleTime: 10 * 60 * 1000, retry: 1 });
  const listen = useQuery({ queryKey: ["podcasts"], queryFn: fetchPodcasts, staleTime: 60 * 60 * 1000, retry: 1 });
  const [playing, setPlaying] = useState(null); // The video or podcast in the pop-up
  const [failed, setFailed] = useState([]); // Stories whose photo didn't load

  let content;
  const stories = news.data ?? [];
  const { videos, slides } = watch.data ?? { videos: [], slides: [] };
  const episodes = listen.data ?? [];
  // Wait for both, so the page doesn't jump when the second one arrives.
  if (news.isPending || watch.isPending) {
    content = <p className="ap-message" role="status">Loading…</p>;
  } else if (stories.length === 0 && videos.length === 0) {
    content = <p className="ap-message" role="alert">Couldn&apos;t load the news. Please try again later.</p>;
  } else {
    const hasPhoto = ({ id, image }) => image && !failed.includes(id);
    // One big story with two beside it, then a row. Any that would leave gaps join the headlines.
    const withPhoto = stories.filter(hasPhoto);
    const featured = withPhoto.slice(0, withPhoto.length < FEATURED ? 1 : FEATURED);
    const rest = withPhoto.slice(FEATURED, FEATURED + ROW);
    const row = rest.length > 1 ? rest : [];
    const photos = [...featured, ...row];
    const storyCard = (story, isLead) => (
      <StoryCard key={story.id} story={story} isLead={isLead} onFail={() => setFailed((ids) => [...ids, story.id])} />
    );
    const headlines = stories.filter((story) => !photos.includes(story));
    content = (
      <>
        {slides.length > 0 && <Slideshow slides={slides} paused={playing !== null} onPlay={setPlaying} />}
        {stories.length > 0 && <Ticker stories={stories.filter(({ isSerious }) => !isSerious).slice(0, 8)} />}
        {photos.length > 0 && (
          <section className="np-section">
            <SectionHeading title="Top stories" count={photos.length} />
            <ul className={`np-featured ${featured.length === 1 ? "is-alone" : ""}`}>
              {featured.map((story, index) => storyCard(story, index === 0))}
            </ul>
            {row.length > 0 && (
              <ul className="np-grid np-stories" style={{ "--across": row.length }}>
                {row.map((story) => storyCard(story, false))}
              </ul>
            )}
          </section>
        )}
        {videos.length > 0 && (
          <Row title="Watch" className="np-videos" count={videos.length}>
            {videos.map((video) => <VideoCard key={video.id} video={video} onPlay={setPlaying} />)}
          </Row>
        )}
        {episodes.length > 0 && (
          <Row title="Listen" className="np-podcasts" count={episodes.length}>
            {episodes.map((episode) => <PodcastCard key={episode.id} episode={episode} onPlay={setPlaying} />)}
          </Row>
        )}
        {headlines.length > 0 && (
          <section className="np-section">
            <SectionHeading title="Headlines" count={headlines.length} />
            <ol className="np-headlines">
              {headlines.map((story, index) => (
                <li key={story.id}>
                  <StoryLink story={story}>
                    <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>
                    <span className="np-title">{story.title}</span>
                    <Byline story={story} />
                    <Arrow />
                  </StoryLink>
                </li>
              ))}
            </ol>
          </section>
        )}
      </>
    );
  }

  return (
    <div className="ap hp np">
      <main>
        <h1 className="np-heading">Culture</h1>
        {content}
      </main>
      <footer className="ap-footer">
        <a className="np-credit" href="https://currentsapi.services/" target="_blank" rel="noreferrer">
          Powered by Currents News API
        </a>
        <br />
        © 2025 Mufugi LLC. All rights reserved.
      </footer>
      <MenuBar />
      {playing && <Player video={playing} onClose={() => setPlaying(null)} />}
    </div>
  );
}
