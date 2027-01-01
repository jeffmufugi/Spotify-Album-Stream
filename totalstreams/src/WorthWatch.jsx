import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import { namesArtist } from "./namesArtist";
import { pause, usePlayer } from "./player";
import PlayMark from "./PlayMark";
import SaveButton from "./SaveButton";
import ShareButton from "./ShareButton";
import useNear from "./useNear";
import useSwipe from "./useSwipe";
import { callVideo, fetchCalls, pickToday, readToday, startToday } from "./videoCalls";
import { shareOf, whyWatch, winnerOf } from "./fiveVideos";
import { useFollowed } from "./yourArtists";
import { withPicture } from "./youtube";
import "./WorthWatch.css";

const FAR = 80; // Pixels to swipe a video away, or less when it's quick
const FAST = 0.4; // Pixels per millisecond
const NUDGE = 40; // Pixels that never count
const AWAY = 160; // Milliseconds
const WAIT = 2800; // To read what everyone said, before the next one comes in

const fetchToday = async () => {
  const kept = readToday();
  if (kept) return kept;
  const videos = await Promise.all(pickToday((await getJson("/api/videos")).videos).map(withPicture));
  return videos.length > 0 ? startToday(videos) : { videos, calls: {} };
};

// The still, which turns into YouTube's player when it's asked for.
const Stage = ({ video, isOpen, onOpen }) => (
  <div className="ww-stage">
    {isOpen ? (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&playsinline=1&rel=0`}
        title={video.title}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    ) : (
      <button type="button" aria-label={`Play ${video.title}`} onClick={onOpen}>
        <img src={video.image} alt="" loading="lazy" />
        <span className="ww-play"><PlayMark /></span>
      </button>
    )}
  </div>
);

// `votes` is undefined until the answer comes, and null without one.
const sayShare = (votes) => {
  if (votes === undefined) return "";
  const share = shareOf(votes);
  return share === null ? "You’re one of the first to call it." : `${share}% say it’s worth it.`;
};

// Five videos a day, one at a time: a reason to watch, the video right there, and their call. It ends with their picks.
export default function WorthWatch({ onPlay }) {
  const [near, isNear] = useNear("watch");
  const { data: today } = useQuery({ queryKey: ["worthWatch", new Date().toLocaleDateString("en-CA")], queryFn: fetchToday, enabled: isNear, staleTime: Infinity, retry: 1 });
  const [made, setMade] = useState({}); // Calls since the page opened
  const [verdict, setVerdict] = useState(null); // The one just called: { id, votes }
  const [again, setAgain] = useState(null); // One of their picks, to watch after all
  const [playing, setPlaying] = useState(null);
  const { isPlaying: hasMusic } = usePlayer();
  useEffect(() => {
    if (hasMusic) setPlaying(null); // Not two sounds at once
  }, [hasMusic]);
  const followed = useFollowed();

  const videos = today?.videos ?? [];
  const calls = { ...today?.calls, ...made };
  const left = videos.filter(({ id }) => calls[id] === undefined);
  const current = videos.find(({ id }) => id === (again ?? verdict?.id)) ?? left[0];
  const isDone = videos.length > 0 && !current;
  const { data: votes = {} } = useQuery({ queryKey: ["videoCalls", videos.map(({ id }) => id).join()], queryFn: () => fetchCalls(videos.map(({ id }) => id)), enabled: isDone, staleTime: 5 * 60 * 1000, retry: false });

  const isOpen = Boolean(current) && playing === current.id;
  const waits = Boolean(verdict) && !isOpen; // Someone who's still watching goes on themselves
  useEffect(() => {
    if (!waits) return;
    const timer = setTimeout(() => setVerdict(null), WAIT);
    return () => clearTimeout(timer);
  }, [waits]);
  const latest = useRef(null);
  // `isSwiped`: the next one is there at once, without what everyone said.
  const call = async (isWorth, isSwiped = false) => {
    const { id } = current;
    latest.current = id;
    setMade((before) => ({ ...before, [id]: isWorth }));
    setPlaying(isSwiped ? null : playing);
    setVerdict(isSwiped ? null : { id });
    const found = await callVideo(id, isWorth);
    if (latest.current === id) setVerdict((now) => now && { id, votes: found });
  };
  const open = () => {
    pause();
    onPlay();
    setPlaying(current.id);
  };
  const next = () => {
    setPlaying(null);
    setVerdict(null);
    setAgain(null);
  };

  // On phones a video follows the finger: right is worth it, left skips it. One that's called already just goes.
  const card = useRef(null);
  const put = (x, isMoving) => {
    const { current: element } = card;
    if (!element) return;
    element.style.animation = "none"; // Even while it's still coming in
    element.style.transition = isMoving ? "none" : `transform ${AWAY}ms ease-out`;
    element.style.transform = x ? `translateX(${x}px) rotate(${x / 60}deg)` : "";
    const isCall = !again && !verdict && Math.abs(x) > 24;
    element.dataset.way = !isCall ? "" : x > 0 ? "worth it" : "skip it";
  };
  const isLeaving = useRef(false);
  const swipe = useSwipe({
    onMove: (x) => !isLeaving.current && put(x, true),
    onEnd: (x, speed) => {
      if (isLeaving.current) return;
      const isGone = Math.abs(x) > FAR || (Math.abs(x) > NUDGE && Math.abs(speed) > FAST && Math.sign(speed) === Math.sign(x));
      if (!isGone) return put(0);
      isLeaving.current = true;
      put(Math.sign(x) * window.innerWidth * 1.1);
      setTimeout(() => {
        isLeaving.current = false;
        if (again || verdict) next();
        else call(x > 0, true);
      }, AWAY);
    },
  });

  if (videos.length === 0) return <div ref={near} />;
  const worth = videos.filter(({ id }) => calls[id]);
  const winner = winnerOf(videos, votes);
  return (
    <section className="hp-section np-section ww">
      <div className="np-top">
        <h2 data-nav="Watch">Worth the watch?</h2>
        <ol className="ww-dots" aria-label={`${videos.length - left.length} of ${videos.length} called`}>
          {videos.map(({ id }) => <li key={id} className={calls[id] === undefined ? (id === current?.id ? "is-on" : undefined) : "is-called"} />)}
        </ol>
      </div>
      {current ? (
        <div key={current.id} ref={card} className="ww-body" {...swipe}>
          <Stage video={current} isOpen={isOpen} onOpen={open} />
          <div className="ww-side">
            <div>
              {followed.some(({ name }) => name === current.show || namesArtist(current.title, name)) && <p className="ww-yours"><span className="txtx1 is-plain">You follow them</span></p>}
              <h3>{whyWatch(current)}</h3>
              <p>{current.title}</p>
            </div>
            <div aria-live="polite">
              {again ? (
                <div className="ww-calls">
                  <button type="button" className="is-main" onClick={next}>back to your picks</button>
                  <SaveButton kind="video" item={current} look="pill" />
                </div>
              ) : verdict ? (
                <>
                  <p className="ww-verdict"><strong>{calls[current.id] ? "Worth it." : "Skipped."}</strong> {sayShare(verdict.votes)}</p>
                  <div className="ww-calls">
                    <button type="button" className={`is-main ${waits ? "is-waiting" : ""}`} onClick={next}>{left.length > 0 ? "next video" : "see your picks"}</button>
                    <SaveButton kind="video" item={current} look="pill" />
                  </div>
                </>
              ) : (
                <div className="ww-calls is-choice">
                  <button type="button" className="is-main" onClick={() => call(true)}>worth it <span className="ww-way">→</span></button>
                  <button type="button" onClick={() => call(false)}><span className="ww-way">←</span> skip it</button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="ww-end">
          <div className="ww-side">
            <div>
              <h3>{worth.length === 0 ? "Nothing made the cut today." : `${worth.length} of ${videos.length} made the cut.`}</h3>
              <p>{winner ? `Everyone’s favorite: ${winner.video.title}, with ${winner.share}% saying it’s worth it.` : "New ones tomorrow."}</p>
            </div>
            {worth.length > 0 && (
              <div className="ww-calls">
                <ShareButton className="is-main" label="share your picks" title="Worth the watch?" text={`Worth the watch today: ${worth.map(({ title }) => title).join(", ")}`} url={`${window.location.origin}/culture`} />
              </div>
            )}
          </div>
          <ol>
            {videos.map((video) => {
              const share = shareOf(votes[video.id]);
              return (
                <li key={video.id} className={calls[video.id] ? undefined : "is-skipped"}>
                  <button type="button" onClick={() => setAgain(video.id)}>
                    <img src={video.image} alt="" loading="lazy" />
                    <span className="ww-name">{video.title}</span>
                    <span className="ww-said">{calls[video.id] ? "worth it" : "skipped"}{share !== null && <span>{share}% worth it</span>}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
