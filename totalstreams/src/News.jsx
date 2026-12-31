import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import Arrow from "./Arrow";
import { countCulture } from "./count";
import Footer from "./Footer";
import MenuBar from "./Menu";
import Part from "./Part";
import PlayMark from "./PlayMark";
import Reader, { Byline, PlayIcon, PopUpLink, VideoByline, VideoLink, sharper } from "./Reader";
import { introduce } from "./recentPlays";
import SaveButton from "./SaveButton";
import SongStory from "./SongStory";
import { rotate, useTurn } from "./rotation";
import { PictureMedia } from "./StoryMedia";
import { getOpened, isNew, rememberOpened, rememberShown, startVisit, useOpened } from "./seenStories";
import usePageTitle from "./usePageTitle";
import usePreview from "./usePreview";
import useStoryMusic from "./useStoryMusic";
import Watch from "./Watch";
import { useFollowed } from "./yourArtists";
import "./AlbumPage.css";
import "./Home.css";
import "./News.css";

const TOP = 6; // Top stories at a time
const FEWEST = 4; // Fewer than this would look empty
const LEADERS = 3; // The biggest stories take turns on top
const FIRST_HEADLINES = 5;
const STAY = 500; // How long a story has to stay on top before its song is looked up

// Whether a headline names an artist, written the same way, so "Future" isn't "the future".
const letter = /[\p{L}\p{N}]/u;
const namesArtist = (title, name) => {
  const at = title.indexOf(name);
  return at >= 0 && !letter.test(title[at - 1] ?? "") && !letter.test(title[at + name.length] ?? "");
};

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
const fetchPodcasts = async () => (await getJson("/api/podcasts")).episodes;

const SectionHeading = ({ title, name, count, fresh = 0, children }) => (
  <div className="np-top">
    <h2 data-nav={name}>{title}</h2>
    {children}
    {fresh > 0 && <span className="np-fresh"><span className="txtx1 is-plain">{fresh} new</span></span>}
    {count > 0 && <span>{String(count).padStart(2, "0")}</span>}
  </div>
);

// On the picture: plays the song or album the story is about, right there.
const HearIt = ({ story }) => {
  const [hasStayed, setStayed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setStayed(true), STAY);
    return () => clearTimeout(timer);
  }, []);
  const music = useStoryMusic(story, hasStayed);
  const songs = music?.songs ?? [];
  useEffect(() => introduce(music?.songs ?? []), [music]);
  const preview = usePreview().from(songs);
  if (songs.length === 0) return null;
  const isPlaying = songs.some((song) => song.preview === preview.url);
  return (
    <button type="button" className="np-hear" aria-label={`${isPlaying ? "Pause" : "Play"} ${music.name} by ${music.artist}`} onClick={() => preview.toggle(isPlaying ? preview.url : songs[0].preview)}>
      <PlayMark isPlaying={isPlaying} />
      <span><strong>{music.name}</strong> {music.artist}</span>
    </button>
  );
};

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
const TopStories = ({ stories, isFresh, isYours, onRead, onFail }) => {
  const [url, setUrl] = useState(null);
  const current = stories.find((story) => story.url === url) ?? stories[0];
  const [isOpen, setOpen] = useState(false); // A post or video, in the picture's place. It stays while the mouse moves around
  const [reads, setReads] = useState(0); // Reading a story closes it
  const pick = (story) => !isOpen && setUrl(story.url);
  const read = (story) => {
    setReads(reads + 1);
    onRead(story);
  };
  return (
    <div className="np-turn np-cover-story">
      <div className={`np-lead ${isOpen ? "is-open" : ""}`}>
      <PopUpLink url={current.url} className="np-stage" tabIndex={-1} aria-hidden="true" onOpen={() => read(current)}>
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
      {!current.isSerious && <PictureMedia key={`${current.url} ${reads}`} story={current} onOpen={setOpen} />}
      {!current.isSerious && !isOpen && <HearIt key={current.url} story={current} />}
      </div>
      <ol>
        {stories.map((story) => (
          <li key={story.url} className={story === current ? "is-on" : undefined}>
            <PopUpLink
              url={story.url}
              onOpen={() => read(story)}
              onPointerEnter={({ pointerType }) => pointerType === "mouse" && pick(story)}
              onFocus={({ currentTarget }) => currentTarget.matches(":focus-visible") && pick(story)}
            >
              <span className="np-title">{story.title}</span>
              <Byline story={story} isNew={isFresh(story)} isYours={isYours(story)} />
            </PopUpLink>
          </li>
        ))}
      </ol>
    </div>
  );
};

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
const Row = ({ title, name, className, count, children }) => {
  const row = useRef(null);
  const scroll = (direction) =>
    row.current.scrollBy({ left: direction * row.current.clientWidth * 0.75, behavior: "smooth" });
  return (
    <section className="np-section">
      <SectionHeading title={title} name={name} count={count}>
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
  const preview = usePreview();
  const [showsAll, setShowsAll] = useState(false); // Of the headlines
  // Stories that name someone they follow say so.
  const followed = useFollowed();
  const isYours = ({ title }) => followed.some(({ name }) => namesArtist(title, name));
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
  const onPage = [...photos, ...(showsAll ? headlines : headlines.slice(0, FIRST_HEADLINES))];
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
  const episodes = rotate(listen.data ?? [], turn);
  const playEpisode = (first) => {
    countOnce("podcast");
    setOpen({ kind: "podcasts", items: episodes, first });
  };
  const readStory = (first) => {
    countOnce("story");
    setOpen({ kind: "stories", items: inOrder, first });
  };
  if (news.isPending) {
    content = <p className="ap-message" role="status">Loading…</p>;
  } else {
    inOrder = [...photos, ...inSets.filter((story) => !photos.includes(story)), ...headlines];
    content = (
      <>
        {photos.length > 0 && (
          <Part name="talk">
            <section className="np-section is-first">
              <SectionHeading title="What everyone’s talking about" name="Stories" fresh={photos.filter(isFresh).length}>
                {sets.length > 1 && <Refresh index={setIndex} count={sets.length} onClick={refresh} />}
              </SectionHeading>
              <TopStories key={`${setTurn} ${setIndex}`} stories={photos} isFresh={isFresh} isYours={isYours} onRead={readStory} onFail={({ id }) => setFailed((ids) => [...ids, id])} />
            </section>
          </Part>
        )}
        {stories.length === 0 && <p className="ap-message" role="alert">Couldn&apos;t load the news. Please try again later.</p>}
        <Part name="song"><SongStory preview={preview} /></Part>
        <Part name="watch"><Watch onPlay={() => countOnce("video")} /></Part>
        {episodes.length > 0 && (
          <Part name="listen">
            <Row title="The stories behind the music" name="Listen" className="np-podcasts" count={episodes.length}>
              {episodes.map((episode) => <PodcastCard key={episode.id} episode={episode} onPlay={playEpisode} />)}
            </Row>
          </Part>
        )}
        {headlines.length > 0 && (
          <Part name="headlines">
            <section className="np-section">
              <SectionHeading title="Also in the news" name="Headlines" count={headlines.length} fresh={headlines.filter(isFresh).length} />
              <ol key={turn} className="np-turn np-headlines">
                {(showsAll ? headlines : headlines.slice(0, FIRST_HEADLINES)).map((story, index) => (
                  <li key={story.id}>
                    <PopUpLink url={story.url} onOpen={() => readStory(story)}>
                      <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>
                      <span className="np-title">{story.title}</span>
                      <Byline story={story} isNew={isFresh(story)} isYours={isYours(story)} />
                      <Arrow />
                    </PopUpLink>
                  </li>
                ))}
              </ol>
              {headlines.length > FIRST_HEADLINES && (
                <button type="button" className="np-all" onClick={() => setShowsAll(!showsAll)}><span className="line">{showsAll ? "show less" : `show all ${headlines.length}`}</span></button>
              )}
            </section>
          </Part>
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
