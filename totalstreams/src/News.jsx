import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import Arrow from "./Arrow";
import browserStore from "./browserStore";
import MenuBar from "./Menu";
import Reader, { Byline, PlayIcon, PopUpLink, VideoByline, VideoLink, sharper } from "./Reader";
import { SMALL_PHOTO_SITES } from "./newsTopics";
import { rotate, useTurn } from "./rotation";
import { freshFirst, getOpened, isNew, rememberOpened, rememberShown, startVisit, useOpened } from "./seenStories";
import { withPicture } from "./youtube";
import "./AlbumPage.css";
import "./Home.css";
import "./News.css";

const FEATURED = 3; // The big story and the two beside it
const ROW = 4; // Cards across under them

const fetchNews = async () => (await getJson("/api/news")).stories;

const fetchVideos = async () => {
  const { slides, videos } = await getJson("/api/videos");
  const all = await Promise.all(
    videos.map(withPicture)
  );
  return { videos: all, slides: slides.map((id) => all.find((video) => video.id === id)) };
};

const fetchPodcasts = async () => (await getJson("/api/podcasts")).episodes;

// The videos the slideshow opened on before, the last one first, so each visit opens on another.
const openers = browserStore("cultureOpeners", [], (saved) => Array.isArray(saved) && saved.every((id) => typeof id === "string"));
// The biggest it hasn't opened on yet, or else the one from longest ago.
const pickOpener = (slides) => {
  const age = ({ id }) => {
    const place = openers.get().indexOf(id);
    return place === -1 ? Infinity : place;
  };
  const oldest = Math.max(...slides.map(age));
  return slides.findIndex((slide) => age(slide) === oldest);
};

// The home page's slideshow, with videos. It waits while one is playing.
const Slideshow = ({ slides, paused, onPlay }) => {
  // The last picture stays underneath while the next one slides over it.
  const [slide, setSlide] = useState(() => {
    const first = pickOpener(slides);
    return { current: first, last: first };
  });
  const current = slide.current % slides.length; // A newer list can be shorter
  const last = slide.last % slides.length;
  const show = (index) => setSlide((slide) => ({ current: index, last: slide.current }));
  const video = slides[current];

  const opener = useRef(video.id);
  useEffect(() => {
    openers.set([opener.current, ...openers.get().filter((id) => id !== opener.current)].slice(0, 30));
  }, []);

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
                        <span className="hp-name"><span className="line">{item.title}</span></span>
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

const SectionHeading = ({ title, count, fresh = 0, children }) => (
  <div className="np-top">
    <h2>{title}</h2>
    {children}
    {fresh > 0 && <span className="np-fresh"><span className="txtx1 is-plain">{fresh} new</span></span>}
    <span>{String(count).padStart(2, "0")}</span>
  </div>
);

const StoryCard = ({ story, isLead, isNew, onRead, onFail }) => (
  <li className={isLead ? "is-lead" : undefined}>
    <PopUpLink url={story.url} onOpen={() => onRead(story)}>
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
      <Byline story={story} isNew={isNew} />
      <span className="np-title">{story.title}</span>
      {story.description && <span className="np-deck">{story.description}</span>}
      {isLead && <span className="np-more">read the story <Arrow /></span>}
    </PopUpLink>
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
  const [open, setOpen] = useState(null); // What the pop-up opened on: { kind, items, first }
  const turn = useTurn();
  // What's new to them comes first, and what they opened last. Within those, the order changes every turn.
  const [before] = useState(startVisit);
  const [openedBefore] = useState(getOpened);
  const opened = useOpened();
  const isFresh = (story) => isNew(story, before) && !opened.includes(story.url);
  const stories = news.data ?? [];
  const inTurn = (list) => freshFirst(rotate(list, turn), before, openedBefore);
  useEffect(() => {
    if (news.data) rememberShown(news.data);
  }, [news.data]);
  const [failed, setFailed] = useState([]); // Stories whose photo didn't load

  let content;
  let inOrder = []; // The stories as they appear on the page
  const slides = watch.data?.slides ?? [];
  const videos = rotate(watch.data?.videos ?? [], turn);
  const episodes = rotate(listen.data ?? [], turn);
  const playVideo = (first) => setOpen({ kind: "videos", items: videos, first });
  const playEpisode = (first) => setOpen({ kind: "podcasts", items: episodes, first });
  const readStory = (first) => setOpen({ kind: "stories", items: inOrder, first });
  // Wait for both, so the page doesn't jump when the second one arrives.
  if (news.isPending || watch.isPending) {
    content = <p className="ap-message" role="status">Loading…</p>;
  } else if (stories.length === 0 && videos.length === 0) {
    content = <p className="ap-message" role="alert">Couldn&apos;t load the news. Please try again later.</p>;
  } else {
    const hasPhoto = ({ id, image }) => image && !failed.includes(id);
    // One big story with two beside it, then a row. Any that would leave gaps join the headlines.
    // The big one needs a sharp photo, and isn't sad news just because that's new.
    const photographed = inTurn(stories.filter(hasPhoto));
    const canLead = ({ source, isSerious }) => !SMALL_PHOTO_SITES.includes(source) && !isSerious;
    // Of those that can be the big one, each gets a turn, new ones before the rest.
    const leaders = stories.filter((story) => hasPhoto(story) && canLead(story));
    const newLeaders = leaders.filter((story) => isNew(story, before) && !openedBefore.includes(story.url));
    const unopened = leaders.filter((story) => !openedBefore.includes(story.url));
    const lead = rotate([newLeaders, unopened, leaders].find((group) => group.length > 0), turn)?.[0] ?? photographed[0];
    const withPhoto = [lead, ...photographed.filter((story) => story !== lead)].filter(Boolean);
    const featured = withPhoto.slice(0, withPhoto.length < FEATURED ? 1 : FEATURED);
    const rest = withPhoto.slice(FEATURED, FEATURED + ROW);
    const row = rest.length > 1 ? rest : [];
    const photos = [...featured, ...row];
    const storyCard = (story, isLead) => (
      <StoryCard key={story.id} story={story} isLead={isLead} isNew={isFresh(story)} onRead={readStory} onFail={() => setFailed((ids) => [...ids, story.id])} />
    );
    const headlines = inTurn(stories.filter((story) => !photos.includes(story)));
    inOrder = [...photos, ...headlines];
    content = (
      <>
        {slides.length > 0 && <Slideshow slides={slides} paused={open !== null} onPlay={playVideo} />}
        {stories.length > 0 && <Ticker stories={stories.filter(({ isSerious }) => !isSerious).slice(0, 8)} />}
        {photos.length > 0 && (
          <section className="np-section">
            <SectionHeading title="Top stories" count={photos.length} fresh={photos.filter(isFresh).length} />
            <ul key={turn} className={`np-turn np-featured ${featured.length === 1 ? "is-alone" : ""}`}>
              {featured.map((story, index) => storyCard(story, index === 0))}
            </ul>
            {row.length > 0 && (
              <ul key={`row ${turn}`} className="np-turn np-grid np-stories" style={{ "--across": row.length }}>
                {row.map((story) => storyCard(story, false))}
              </ul>
            )}
          </section>
        )}
        {videos.length > 0 && (
          <Row title="Watch" className="np-videos" count={videos.length}>
            {videos.map((video) => <VideoCard key={video.id} video={video} onPlay={playVideo} />)}
          </Row>
        )}
        {episodes.length > 0 && (
          <Row title="Listen" className="np-podcasts" count={episodes.length}>
            {episodes.map((episode) => <PodcastCard key={episode.id} episode={episode} onPlay={playEpisode} />)}
          </Row>
        )}
        {headlines.length > 0 && (
          <section className="np-section">
            <SectionHeading title="Headlines" count={headlines.length} fresh={headlines.filter(isFresh).length} />
            <ol key={turn} className="np-turn np-headlines">
              {headlines.map((story, index) => (
                <li key={story.id}>
                  <PopUpLink url={story.url} onOpen={() => readStory(story)}>
                    <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>
                    <span className="np-title">{story.title}</span>
                    <Byline story={story} isNew={isFresh(story)} />
                    <Arrow />
                  </PopUpLink>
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
          <span className="line">Powered by Currents News API</span>
        </a>
        <br />
        © 2025 Mufugi LLC. All rights reserved.
      </footer>
      <MenuBar />
      {open && <Reader {...open} onSee={open.kind === "stories" ? rememberOpened : undefined} onClose={() => setOpen(null)} />}
    </div>
  );
}
