import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import Arrow from "./Arrow";
import browserStore from "./browserStore";
import { countCulture } from "./count";
import Footer from "./Footer";
import MenuBar from "./Menu";
import MusicVideos from "./MusicVideos";
import Reader, { Byline, PlayIcon, PopUpLink, VideoByline, VideoLink, sharper } from "./Reader";
import SaveButton from "./SaveButton";
import { rotate, useTurn } from "./rotation";
import { getOpened, isNew, rememberOpened, rememberShown, startVisit, useOpened } from "./seenStories";
import useSlideshow from "./useSlideshow";
import { withPicture } from "./youtube";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
import "./News.css";

const TOP = 6; // Top stories at a time
const FEWEST = 4; // Fewer than this would look empty
const LEADERS = 3; // The biggest stories take turns on top

// Splits the stories into sets to refresh through, each with one story per artist where possible.
// What's left over goes to the headlines.
const makeSets = (stories) => {
  const left = [...stories];
  const sets = [];
  while (left.length > 0) {
    const set = [];
    const artists = new Set();
    while (set.length < TOP && left.length > 0) {
      const other = left.findIndex(({ about = [] }) => !about.some((artist) => artists.has(artist)));
      const [story] = left.splice(Math.max(other, 0), 1);
      story.about?.forEach((artist) => artists.add(artist));
      set.push(story);
    }
    if (sets.length === 0 || set.length >= FEWEST) sets.push(set);
  }
  return sets;
};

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

// The home page's slideshow, with videos. It waits while one is playing or the visitor is on it.
const Slideshow = ({ slides, isPlaying, onPlay }) => {
  // The last picture stays underneath while the next one slides over it.
  const [slide, setSlide] = useState(() => {
    const first = pickOpener(slides);
    return { current: first, last: first };
  });
  const current = slide.current % slides.length; // A newer list can be shorter
  const last = slide.last % slides.length;
  const show = (index) => setSlide((slide) => ({ current: index, last: slide.current }));
  const video = slides[current];
  const { isHeld, area, button } = useSlideshow(current);
  const paused = isPlaying || isHeld;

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
    <div className="ap-main hp-hero np-hero" {...area}>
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
            <SaveButton kind="video" item={video} look="pill" />
          </div>
        </div>

        {slides.length > 1 && (
          <section className="hp-next">
            <div key={current} className="hp-progress" style={paused ? { animation: "none" } : undefined} />
            <div className="hp-upnext">
              <h2>Up next:</h2>
              {button}
            </div>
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

const SectionHeading = ({ title, count, fresh = 0, children }) => (
  <div className="np-top">
    <h2>{title}</h2>
    {children}
    {fresh > 0 && <span className="np-fresh"><span className="txtx1 is-plain">{fresh} new</span></span>}
    {count > 0 && <span>{String(count).padStart(2, "0")}</span>}
  </div>
);

// Swaps the top stories for the next set.
const Refresh = ({ index, count, onClick }) => {
  const [turns, setTurns] = useState(0);
  const click = () => {
    setTurns(turns + 1);
    onClick();
  };
  return (
    <button type="button" className="np-refresh" aria-label="Show other stories" onClick={click}>
      <span>refresh</span>
      <svg viewBox="0 0 24 24" aria-hidden="true" style={{ transform: `rotate(${turns * 360}deg)` }}>
        <path d="M20 12a8 8 0 1 1-2.6-5.9M20 3v4.5h-4.5" />
      </svg>
      <span className="np-set" role="status" aria-label={`Set ${index + 1} of ${count}`}>{index + 1}/{count}</span>
    </button>
  );
};

// The top stories: one picture, beside a list of headlines. It shows the story the mouse or keyboard is on.
const TopStories = ({ stories, isFresh, onRead, onFail }) => {
  const [url, setUrl] = useState(null);
  const current = stories.find((story) => story.url === url) ?? stories[0];
  return (
    <div className="np-turn np-cover-story">
      <PopUpLink url={current.url} className="np-stage" tabIndex={-1} aria-hidden="true" onOpen={() => onRead(current)}>
        {stories.map((story) => (
          <img
            key={story.url}
            className={story === current ? "is-on" : undefined}
            src={sharper(story.image)}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onLoad={({ currentTarget }) => currentTarget.naturalWidth < 50 && onFail(story)}
            onError={() => onFail(story)}
          />
        ))}
      </PopUpLink>
      <ol>
        {stories.map((story) => (
          <li key={story.url} className={story === current ? "is-on" : undefined}>
            <PopUpLink
              url={story.url}
              onOpen={() => onRead(story)}
              onPointerEnter={({ pointerType }) => pointerType === "mouse" && setUrl(story.url)}
              onFocus={({ currentTarget }) => currentTarget.matches(":focus-visible") && setUrl(story.url)}
            >
              <span className="np-title">{story.title}</span>
              <Byline story={story} isNew={isFresh(story)} />
            </PopUpLink>
          </li>
        ))}
      </ol>
    </div>
  );
};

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
    <SaveButton kind="video" item={video} />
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
    <SaveButton kind="podcast" item={episode} look="glass" />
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
  usePageTitle("Culture");
  const news = useQuery({ queryKey: ["news"], queryFn: fetchNews, staleTime: 10 * 60 * 1000 });
  const watch = useQuery({ queryKey: ["videos"], queryFn: fetchVideos, staleTime: 10 * 60 * 1000, retry: 1 });
  const listen = useQuery({ queryKey: ["podcasts"], queryFn: fetchPodcasts, staleTime: 60 * 60 * 1000, retry: 1 });
  const [open, setOpen] = useState(null); // What the pop-up opened on: { kind, items, first }
  const counted = useRef(new Set()); // Each kind counts once per look at the page
  const countOnce = (item) => {
    if (counted.current.has(item)) return;
    counted.current.add(item);
    countCulture(item);
  };
  useEffect(() => countOnce("culture"), []);
  const turn = useTurn();
  // The server sorts the stories by who they're about and how new they are. The ones they opened go last.
  const [before] = useState(startVisit);
  const [openedBefore] = useState(getOpened);
  const opened = useOpened();
  const isFresh = (story) => isNew(story, before) && !opened.includes(story.url);
  const stories = news.data ?? [];
  const openedLast = (list) => list.toSorted((a, b) => openedBefore.includes(a.url) - openedBefore.includes(b.url));
  const [failed, setFailed] = useState([]); // Stories whose photo didn't load
  // The set they refreshed to. The order holds still until they've seen them all, so nothing repeats.
  const [refreshed, setRefreshed] = useState({ index: 0, turn: null });
  const setTurn = refreshed.turn ?? turn;
  const hasPhoto = ({ id, image }) => image && !failed.includes(id);
  // Sad news stays in the headlines, without a picture.
  const pictured = stories.filter((story) => hasPhoto(story) && !story.isSerious);
  const sets = makeSets(openedLast(pictured));
  if (sets[0]) sets[0] = [...rotate(sets[0].slice(0, LEADERS), setTurn), ...sets[0].slice(LEADERS)];
  const setIndex = refreshed.index % Math.max(sets.length, 1);
  const photos = sets[setIndex] ?? [];
  const inSets = sets.flat();
  const headlines = openedLast(stories.filter((story) => !inSets.includes(story)));
  const refresh = () => {
    const next = (setIndex + 1) % sets.length;
    setRefreshed({ index: next, turn: next === 0 ? null : setTurn });
  };

  // Only what was on the page counts as seen, so the other sets can still be new next time.
  const onPage = [...photos, ...headlines];
  const shownKey = onPage.map(({ url }) => url).join(" ");
  const nextPicture = sets[(setIndex + 1) % sets.length]?.[0].image;
  useEffect(() => {
    if (shownKey) rememberShown(onPage);
  }, [shownKey]);
  useEffect(() => {
    if (!nextPicture) return;
    const picture = new Image(); // Ready before they refresh
    picture.referrerPolicy = "no-referrer";
    picture.src = sharper(nextPicture);
  }, [nextPicture]);

  let content;
  let inOrder = []; // The stories as they appear on the page
  const slides = watch.data?.slides ?? [];
  const watched = watch.data?.videos ?? [];
  const videos = [...rotate(watched.slice(0, 5), turn), ...watched.slice(5)]; // The best stay in front
  const episodes = rotate(listen.data ?? [], turn);
  const playVideo = (first) => {
    countOnce("video");
    setOpen({ kind: "videos", items: videos, first });
  };
  const playEpisode = (first) => {
    countOnce("podcast");
    setOpen({ kind: "podcasts", items: episodes, first });
  };
  const readStory = (first) => {
    countOnce("story");
    setOpen({ kind: "stories", items: inOrder, first });
  };
  // Wait for both, so the page doesn't jump when the second one arrives.
  if (news.isPending || watch.isPending) {
    content = <p className="ap-message" role="status">Loading…</p>;
  } else if (stories.length === 0 && videos.length === 0) {
    content = <p className="ap-message" role="alert">Couldn&apos;t load the news. Please try again later.</p>;
  } else {
    inOrder = [...photos, ...inSets.filter((story) => !photos.includes(story)), ...headlines];
    content = (
      <>
        {slides.length > 0 && <Slideshow slides={slides} isPlaying={open !== null} onPlay={playVideo} />}
        {photos.length > 0 && (
          <section className="np-section">
            <SectionHeading title="Top stories" fresh={photos.filter(isFresh).length}>
              {sets.length > 1 && <Refresh index={setIndex} count={sets.length} onClick={refresh} />}
            </SectionHeading>
            <TopStories key={`${setTurn} ${setIndex}`} stories={photos} isFresh={isFresh} onRead={readStory} onFail={({ id }) => setFailed((ids) => [...ids, id])} />
          </section>
        )}
        {videos.length > 0 && (
          <Row title="Watch" className="np-videos" count={videos.length}>
            {videos.map((video) => <VideoCard key={video.id} video={video} onPlay={playVideo} />)}
          </Row>
        )}
        <MusicVideos />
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
      <Footer>
        <a className="np-credit" href="https://currentsapi.services/" target="_blank" rel="noreferrer">
          <span className="line">Powered by Currents News API</span>
        </a>
      </Footer>
      <MenuBar />
      {open && <Reader {...open} onSee={open.kind === "stories" ? rememberOpened : undefined} onClose={() => setOpen(null)} />}
    </div>
  );
}
