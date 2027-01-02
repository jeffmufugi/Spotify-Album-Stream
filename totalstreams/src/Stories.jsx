import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import { mixStories } from "./cultureMix";
import { namesArtist } from "./namesArtist";
import PlayMark from "./PlayMark";
import Reader, { Byline, PopUpLink, sharper } from "./Reader";
import { introduce } from "./recentPlays";
import { getTurn } from "./rotation";
import Ruler from "./Ruler";
import SaveButton from "./SaveButton";
import { getOpened, isNew, rememberOpened, rememberShown, startVisit, useOpened } from "./seenStories";
import { PictureMedia } from "./StoryMedia";
import useFlick from "./useFlick";
import usePreview from "./usePreview";
import useRested from "./useRested";
import useStoryMusic from "./useStoryMusic";
import { useFollowed } from "./yourArtists";
import "./Stories.css";

const STAY = 500; // How long a story has to stay before its song is looked up
const TEN_MINUTES = 10 * 60 * 1000;
const fetchNews = async () => (await getJson("/api/news")).stories;
const fetchVideos = async () => (await getJson("/api/videos")).videos;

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

// Everything new to watch and open, one at a time: news with its video or post, and new videos. They play in the picture's place.
// `onSee` hears "story" or "video" when one is opened.
export default function Stories({ onSee }) {
  const news = useQuery({ queryKey: ["news"], queryFn: fetchNews, staleTime: TEN_MINUTES });
  const clips = useQuery({ queryKey: ["videos"], queryFn: fetchVideos, staleTime: TEN_MINUTES, retry: 1 });
  const [turn] = useState(getTurn); // The order holds still while they're here
  const [before] = useState(startVisit);
  const [openedBefore] = useState(getOpened);
  const opened = useOpened();
  const followed = useFollowed();
  const [failed, setFailed] = useState([]); // Whose picture didn't load
  const [current, setCurrent] = useState(null);
  const [isOpen, setOpen] = useState(false); // A post or video, in the picture's place
  const [reading, setReading] = useState(null);
  const [reads, setReads] = useState(0); // Reading a story closes it

  const isReady = !news.isPending && !clips.isPending; // One at a time would change the order under their finger
  const stories = isReady ? mixStories(news.data ?? [], clips.data ?? [], turn, openedBefore).filter(({ id }) => !failed.includes(id)) : [];
  const at = Math.max(0, stories.findIndex(({ id }) => id === current));
  const story = stories[at];
  const flick = useFlick(stories, story, ({ id }) => setCurrent(id));
  const rested = useRested(story?.id, 400);
  const fail = ({ id }) => {
    setCurrent(id === story.id ? (stories[at + 1] ?? stories[0]).id : story.id);
    setFailed((ids) => [...ids, id]);
  };

  // Only the ones they stop on count as seen, so the rest can still be new next time.
  useEffect(() => {
    if (story && rested === story.id) rememberShown([story]);
  }, [rested, story?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // The next few are ready before they slide there
  const links = stories.map(({ image }) => sharper(image)).join(" ");
  useEffect(() => {
    if (!links) return;
    const all = links.split(" ");
    const timer = setTimeout(() => {
      for (const step of [1, -1, 2, -2, 3]) Object.assign(new Image(), { referrerPolicy: "no-referrer", src: all[(at + step + all.length) % all.length] });
    }, 200);
    return () => clearTimeout(timer);
  }, [at, links]);
  const hearOpen = useCallback(
    (isNow) => {
      setOpen(isNow);
      if (!isNow || !story) return;
      rememberOpened(story);
      onSee(story.isVideo ? "video" : "story");
    },
    [story?.id] // eslint-disable-line react-hooks/exhaustive-deps
  );

  if (!isReady) return <p className="ap-message" role="status">Loading…</p>;
  if (!story) return <p className="ap-message" role="alert">Couldn&apos;t load the news. Please try again later.</p>;

  const isFresh = isNew(story, before) && !opened.includes(story.url);
  const isYours = followed.some(({ name }) => name === story.site || namesArtist(story.title, name));
  const read = () => {
    setReads(reads + 1);
    onSee("story");
    setReading(story);
  };
  return (
    <section className="np-section is-first cs-stories">
      <div className="np-top"><h2 data-nav="Stories">What everyone’s talking about</h2></div>
      <div className="rz-pair so">
        <div className={`so-stage ${isOpen ? "is-open" : ""}`} {...flick}>
          <img
            key={`picture ${story.id}`} // Not the same as the song's button, which has the story's link
            src={sharper(story.image)}
            alt=""
            referrerPolicy="no-referrer"
            onLoad={({ currentTarget }) => currentTarget.naturalWidth < 50 && fail(story)}
            onError={() => fail(story)}
          />
          <PictureMedia key={`${story.url} ${reads}`} story={story} onOpen={hearOpen} />
          {!story.isVideo && !isOpen && <HearIt key={story.url} story={story} />}
        </div>
        <Ruler key={stories.length} count={stories.length} index={at} onPick={(index) => setCurrent(stories[index].id)} name="Story" label={(index) => `${index + 1} of ${stories.length}`} loops />
        <div className="so-words">
          <Byline story={story} isNew={isFresh} isYours={isYours} />
          <h3 className="so-title">{story.isVideo ? story.title : <PopUpLink url={story.url} onOpen={read}>{story.title}</PopUpLink>}</h3>
          {story.description && <p className="so-more">{story.description}</p>}
          <div className="ap-links">
            {!story.isVideo && <button type="button" className="is-main" onClick={read}><span>read it</span></button>}
            <SaveButton key={story.id} kind={story.isVideo ? "video" : "story"} item={story} look="pill" />
          </div>
        </div>
      </div>
      {reading && <Reader kind="stories" items={stories.filter(({ isVideo }) => !isVideo)} first={reading} onSee={rememberOpened} onClose={() => setReading(null)} />}
    </section>
  );
}
