import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "./account";
import { useProfile } from "./profile";
import { claimHandle, explain, fetchReviews, HANDLE, isSample, keyOf, LONGEST_REVIEW, REASONS, removeReview, reportReview, saveReview } from "./reviewStore";
import { compare, meaningOf, sayCount } from "./ratingWords";
import { PopUp, SignInFor } from "./SignIn";
import Stars, { inWords, PickStars } from "./Stars";
import "./Home.css";
import "./Reviews.css";

const full = (number) => number.toLocaleString("en-US");
const showDay = (at) => {
  const days = Math.floor((Date.now() - new Date(at)) / 864e5);
  if (days < 1) return "today";
  if (days < 7) return `${days}d ago`;
  return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

export const useReviews = (album) => {
  const user = useAccount();
  return useInfiniteQuery({
    queryKey: ["reviews", album ? keyOf(album) : null, user?.id],
    queryFn: ({ pageParam }) => fetchReviews(album, pageParam),
    initialPageParam: null,
    getNextPageParam: (page) => (page.more ? page.reviews.at(-1).at : undefined),
    enabled: Boolean(album),
    staleTime: 60 * 1000,
    // Signing in asks again. Until that's here, the page keeps what it had.
    placeholderData: (before, query) => (album && query?.queryKey[1] === keyOf(album) ? before : undefined),
  });
};

const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const scrollTo = (element, block) => element?.scrollIntoView({ block, behavior: isCalm() ? "auto" : "smooth" });

// The visitor's own rating of an album. Anyone can tap a star: if they still have to sign in or pick a username,
// their stars wait for it, then save by themselves.
export const useRating = (album) => {
  const user = useAccount();
  const client = useQueryClient();
  const { data, isPlaceholderData, isError } = useReviews(album);
  const summary = data?.pages[0];
  const isIn = isSample || Boolean(user);
  const isKnown = isIn && Boolean(summary) && !isPlaceholderData; // Whether `summary` is about them
  const [waiting, setWaiting] = useState(null);
  const [saving, setSaving] = useState(null);
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const refresh = () => client.invalidateQueries({ queryKey: ["reviews", keyOf(album)] });

  const attempt = async (action) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await refresh();
      return true;
    } catch (problem) {
      setError(explain(problem));
      return false;
    } finally {
      setBusy(false);
      setSaving(null);
    }
  };
  const save = (stars) => {
    setSaving(stars);
    return attempt(() => saveReview(album, stars, summary.mine?.words ?? ""));
  };
  const rate = (stars) => {
    if (!album || isBusy) return;
    if (isKnown && summary.handle) save(stars);
    else setWaiting(stars);
  };
  useEffect(() => {
    if (!waiting || !isKnown || !summary.handle) return;
    setWaiting(null);
    save(waiting);
  });

  const forget = () => setWaiting(null);
  const popUp = !waiting ? null : !isIn ? (
    <SignInFor title="Save your rating" why={`You gave ${album.name} ${inWords(waiting)}. Enter your email and we'll send a code to save it. It's free, and there's no password.`} onClose={forget} />
  ) : isKnown && !summary.handle ? (
    <PickHandle
      onPicked={async () => {
        await saveReview(album, waiting, summary.mine?.words ?? "");
        setWaiting(null);
        await refresh();
      }}
      onClose={forget}
    />
  ) : null;
  return { summary, isError, stars: waiting ?? saving ?? summary?.mine?.stars, rate, attempt, refresh, isBusy, error, popUp };
};

const showScore = (average) => (average / 2).toFixed(1);

// How many people gave each rating, from half a star to five. The visitor's own is darker.
const Spread = ({ spread, mine }) => {
  const top = Math.max(...spread, 1);
  return (
    <span className="rv-spread" role="img" aria-label={spread.map((n, i) => `${inWords(i + 1)}: ${n}`).join(", ")}>
      {spread.map((n, i) => (
        <span key={i} className={mine?.stars === i + 1 ? "is-mine" : undefined} title={`${inWords(i + 1)}: ${full(n)}`}><i style={{ height: `${(n / top) * 100}%` }} /></span>
      ))}
    </span>
  );
};

// Right under the album's name: what everyone gave it, from the first rating on, and stars to tap. The question
// becomes what their stars mean.
export function RateBar({ album, onWrite }) {
  const { summary, isError, stars, rate, isBusy, error, popUp } = useRating(album);
  const [over, setOver] = useState(null);
  const { count = 0, average, spread, mine } = summary ?? {};
  const shown = over ?? stars;
  const title = shown ? meaningOf(shown) : "How was it?";
  const problem = error ?? (isError ? "Couldn't load the ratings. Try again in a moment." : null);
  return (
    <section className="hp yo rt" aria-label="Ratings">
      {count > 0 && (
        <button type="button" className="rt-score" aria-label={`${showScore(average)} out of 5, from ${sayCount(count)}. See the reviews`} onClick={() => scrollTo(document.getElementById("reviews"), "start")}>
          <span><strong>{showScore(average)}</strong><span className="line">{sayCount(count)}</span></span>
          <Spread spread={spread} mine={mine} />
        </button>
      )}
      <div className="rt-yours">
        <div>
          <p className="rt-title" role="status"><span key={title}>{title}</span></p>
          <p className="rt-note">
            {problem ? <span role="alert">{problem}</span> : mine ? <button type="button" onClick={onWrite}><span className="line">{mine.words ? "edit your review" : "say why"}</span></button> : summary && <span>{count === 0 ? sayCount(0) : "Tap to rate it"}</span>}
          </p>
        </div>
        <PickStars stars={stars} onPick={rate} onOver={setOver} isBusy={isBusy} />
      </div>
      {popUp}
    </section>
  );
}

const Score = ({ count, average, spread, mine }) => {
  if (count === 0) return <p className="rv-none">Nobody has rated this yet. Yours could be the first.</p>;
  return (
    <div className="rv-score">
      <p><strong>{showScore(average)}</strong><span>out of 5<br />{sayCount(count)}</span></p>
      <Spread spread={spread} mine={mine} />
      <div className="rv-ends" aria-hidden="true"><span>½</span><span>5</span></div>
    </div>
  );
};

// Asked once, the first time they rate something.
const PickHandle = ({ first, onPicked, onClose }) => {
  const { name } = useProfile();
  const [handle, setHandle] = useState(first ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 20));
  const [error, setError] = useState(null);
  const [isBusy, setBusy] = useState(false);
  const submit = (close) => async (event) => {
    event.preventDefault();
    if (isBusy) return;
    if (!HANDLE.test(handle)) return setError("Use 3 to 20 letters, numbers or _.");
    setBusy(true);
    try {
      await claimHandle(handle);
      await onPicked();
      close();
    } catch (problem) {
      setError(explain(problem));
      setBusy(false);
    }
  };
  return (
    <PopUp label="Pick a username" onClose={onClose}>
      {(close) => (
        <form className="ac-form" onSubmit={submit(close)}>
          <h2>Pick a username</h2>
          <p>It goes next to your reviews, where anyone can see it. Your email never shows.</p>
          <input
            name="username"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-label="Your username"
            placeholder="username"
            maxLength={20}
            autoFocus
            value={handle}
            onChange={(event) => {
              setHandle(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""));
              setError(null);
            }}
          />
          <p className="ac-error" role="alert">{error}</p>
          <div className="ac-buttons"><button type="submit" className="is-main" disabled={isBusy || handle.length < 3}>{isBusy ? "one moment…" : "that's me"}</button></div>
        </form>
      )}
    </PopUp>
  );
};

const Write = ({ album, mine, attempt, isBusy, onDone }) => {
  const field = useRef(null);
  const [words, setWords] = useState(mine.words);
  useEffect(() => {
    field.current.focus({ preventScroll: true });
    scrollTo(field.current, "center"); // It can be opened from the top of the page
  }, []);
  const post = async (event) => {
    event.preventDefault();
    if (await attempt(() => saveReview(album, mine.stars, words))) onDone();
  };
  const left = LONGEST_REVIEW - words.length;
  return (
    <form onSubmit={post}>
      <textarea ref={field} aria-label="Your review" placeholder="A line is plenty." rows={4} maxLength={LONGEST_REVIEW} value={words} onChange={(event) => setWords(event.target.value)} />
      <p className="rv-tools">
        <button type="submit" className="rv-post" disabled={isBusy || words.trim() === mine.words}>{isBusy ? "one moment…" : "post"}</button>
        <button type="button" onClick={onDone}><span className="line">cancel</span></button>
        {left < 100 && <span>{left} left</span>}
      </p>
    </form>
  );
};

const Yours = ({ album, isWriting, setWriting }) => {
  const { summary, stars, rate, attempt, refresh, isBusy, error, popUp } = useRating(album);
  const [isNaming, setNaming] = useState(false);
  const { mine, handle } = summary;
  const remove = async () => {
    if (await attempt(() => removeReview(album))) setWriting(false);
  };
  return (
    <div className="rv-yours">
      <h3>{mine ? "Your rating" : "What did you think?"}</h3>
      <PickStars stars={stars} onPick={rate} isBusy={isBusy} />
      {compare(summary) && <p className="rv-compare">{compare(summary)}</p>}
      {mine && !isWriting && (
        <>
          {mine.words && <p className="rv-words">{mine.words}</p>}
          <p className="rv-tools">
            <button type="button" onClick={() => setWriting(true)}><span className="line">{mine.words ? "edit review" : "add a review"}</span></button>
            <button type="button" disabled={isBusy} onClick={remove}><span className="line">remove</span></button>
          </p>
        </>
      )}
      {mine && isWriting && <Write album={album} mine={mine} attempt={attempt} isBusy={isBusy} onDone={() => setWriting(false)} />}
      {error && <p className="rv-error" role="alert">{error}</p>}
      {handle && <p className="rv-as">as @{handle} · <button type="button" onClick={() => setNaming(true)}><span className="line">change</span></button></p>}
      {popUp}
      {isNaming && <PickHandle first={handle} onPicked={refresh} onClose={() => setNaming(false)} />}
    </div>
  );
};

const Review = ({ review, canReport }) => {
  const [step, setStep] = useState(review.reported ? "done" : null);
  const report = async (why) => {
    setStep("done");
    await reportReview(review.id, why).catch(() => setStep("failed"));
  };
  return (
    <li>
      <p className="rv-who"><strong>@{review.handle}</strong> <Stars stars={review.stars} /> <span>{showDay(review.at)}</span></p>
      <p className="rv-words">{review.words}</p>
      {canReport && (
        <p className="rv-report" aria-live="polite">
          {step === null && <button type="button" onClick={() => setStep("why")}>report</button>}
          {step === "why" && <>{Object.entries(REASONS).map(([why, name]) => <button key={why} type="button" onClick={() => report(why)}>{name}</button>)}<button type="button" onClick={() => setStep(null)}>never mind</button></>}
          {step === "done" && "Reported. We'll take a look."}
          {step === "failed" && <>Couldn&apos;t send it. <button type="button" onClick={() => setStep("why")}>try again</button></>}
        </p>
      )}
    </li>
  );
};

// An album's score, the visitor's own rating, and what people wrote, the newest first.
export default function Reviews({ album, isWriting, setWriting }) {
  const user = useAccount();
  const { data, isError, fetchNextPage, hasNextPage, isFetchingNextPage } = useReviews(album);
  const isIn = isSample || Boolean(user);
  const summary = data?.pages[0];
  const reviews = data?.pages.flatMap((page) => page.reviews) ?? [];
  return (
    <section id="reviews" className="hp yo rv">
      <h2 data-nav="Reviews">Ratings and reviews:</h2>
      {isSample && <p className="rv-sample">Made-up ratings, only on this computer</p>}
      {isError && <p className="rv-none" role="alert">Couldn&apos;t load the ratings. Try again in a moment.</p>}
      {summary && (
        <div className="rv-grid">
          <div className="rv-side">
            <Score {...summary} />
            <Yours album={album} isWriting={isWriting} setWriting={setWriting} />
          </div>
          <div className="rv-list">
            {reviews.length === 0 ? (
              <p className="rv-none">No reviews yet. One good line is all it takes.</p>
            ) : (
              <ul>{reviews.map((review) => <Review key={review.id} review={review} canReport={isIn} />)}</ul>
            )}
            {hasNextPage && <button type="button" className="rv-more" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>{isFetchingNextPage ? "loading…" : "more reviews"}</button>}
            <p className="rv-rules">Be honest, not hateful. No links. <Link to="/privacy" className="line">How reviews work</Link> · <Link to="/terms" className="line">Terms</Link></p>
          </div>
        </div>
      )}
    </section>
  );
}
