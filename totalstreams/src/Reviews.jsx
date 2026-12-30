import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "./account";
import { useProfile } from "./profile";
import { claimHandle, explain, FEWEST_FOR_SCORE, fetchReviews, HANDLE, isSample, keyOf, LONGEST_REVIEW, REASONS, removeReview, reportReview, saveReview } from "./reviewStore";
import Account from "./SignIn";
import Stars, { inWords, PickStars } from "./Stars";
import "./Home.css";
import "./Reviews.css";

const full = (number) => number.toLocaleString("en-US");
const plural = (number, word) => `${full(number)} ${word}${number === 1 ? "" : "s"}`;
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
  });
};

// Under the album's name: its score, and the way to the ratings further down.
export function ScoreLine({ album }) {
  const { data } = useReviews(album);
  const { count = 0, average, mine } = data?.pages[0] ?? {};
  const go = () => document.getElementById("reviews")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return (
    <button type="button" className="rv-line" onClick={go} style={data ? undefined : { visibility: "hidden" }}>
      {count >= FEWEST_FOR_SCORE && <><Stars stars={Math.round(average)} /> <strong>{(average / 2).toFixed(1)}</strong></>}
      <span className="line">{mine ? `you gave it ${mine.stars / 2}` : count === 0 ? "be the first to rate it" : "rate it"}</span>
    </button>
  );
}

const Score = ({ count, average, spread }) => {
  const top = Math.max(...spread, 1);
  if (count === 0) return <p className="rv-none">Nobody has rated this yet. Yours could be the first.</p>;
  return (
    <div className="rv-score">
      {count >= FEWEST_FOR_SCORE ? (
        <p><strong>{(average / 2).toFixed(1)}</strong><span>out of 5<br />{plural(count, "rating")}</span></p>
      ) : (
        <p className="rv-soon">{plural(count, "rating")} so far. The score shows at {FEWEST_FOR_SCORE}.</p>
      )}
      <div className="rv-spread" role="img" aria-label={spread.map((n, i) => `${inWords(i + 1)}: ${n}`).join(", ")}>
        {spread.map((n, i) => (
          <span key={i} title={`${inWords(i + 1)}: ${full(n)}`}><i style={{ height: `${Math.max(2, (n / top) * 100)}%` }} /></span>
        ))}
      </div>
      <div className="rv-ends" aria-hidden="true"><span>½</span><span>5</span></div>
    </div>
  );
};

// Asked once, the first time they rate something.
const PickHandle = ({ first, onPicked, onClose }) => {
  const { name } = useProfile();
  const dialog = useRef(null);
  const [handle, setHandle] = useState(first ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 20));
  const [error, setError] = useState(null);
  const [isBusy, setBusy] = useState(false);
  useEffect(() => dialog.current.showModal(), []);
  const submit = async (event) => {
    event.preventDefault();
    if (isBusy) return;
    if (!HANDLE.test(handle)) return setError("Use 3 to 20 letters, numbers or _.");
    setBusy(true);
    try {
      await claimHandle(handle);
      await onPicked();
      dialog.current?.close();
    } catch (problem) {
      setError(explain(problem));
      setBusy(false);
    }
  };
  return (
    <dialog ref={dialog} className="ac" aria-label="Pick a username" onClose={onClose} onClick={(event) => event.target === event.currentTarget && dialog.current.close()}>
      <button type="button" className="ac-close" aria-label="Close" onClick={() => dialog.current.close()}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
      </button>
      <form className="ac-form" onSubmit={submit}>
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
    </dialog>
  );
};

const Yours = ({ album, handle, mine, onChange }) => {
  const [words, setWords] = useState(mine?.words ?? "");
  const [isWriting, setWriting] = useState(false);
  const [naming, setNaming] = useState(null); // The rating that waits for a username, or true for a new one
  const [error, setError] = useState(null);
  const [isBusy, setBusy] = useState(false);
  const attempt = async (action) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await onChange();
      return true;
    } catch (problem) {
      setError(explain(problem));
      return false;
    } finally {
      setBusy(false);
    }
  };
  // A rating saves by itself. Words wait for the button.
  const rate = (stars) => (handle ? attempt(() => saveReview(album, stars, mine?.words ?? "")) : setNaming(stars));
  const post = async (event) => {
    event.preventDefault();
    if (await attempt(() => saveReview(album, mine.stars, words))) setWriting(false);
  };
  const remove = async () => {
    if (await attempt(() => removeReview(album))) {
      setWords("");
      setWriting(false);
    }
  };
  const left = LONGEST_REVIEW - words.length;
  return (
    <div className="rv-yours">
      <h3>{mine ? "Your rating" : "What did you think?"}</h3>
      <PickStars stars={mine?.stars} onPick={rate} isBusy={isBusy} />
      {mine && !isWriting && (
        <>
          {mine.words && <p className="rv-words">{mine.words}</p>}
          <p className="rv-tools">
            <button type="button" onClick={() => { setWords(mine.words); setWriting(true); }}><span className="line">{mine.words ? "edit review" : "add a review"}</span></button>
            <button type="button" disabled={isBusy} onClick={remove}><span className="line">remove</span></button>
          </p>
        </>
      )}
      {mine && isWriting && (
        <form onSubmit={post}>
          <textarea aria-label="Your review" placeholder="A line is plenty." rows={4} maxLength={LONGEST_REVIEW} autoFocus value={words} onChange={(event) => setWords(event.target.value)} />
          <p className="rv-tools">
            <button type="submit" className="rv-post" disabled={isBusy || words.trim() === mine.words}>{isBusy ? "one moment…" : "post"}</button>
            <button type="button" onClick={() => { setWriting(false); setError(null); }}><span className="line">cancel</span></button>
            {left < 100 && <span>{left} left</span>}
          </p>
        </form>
      )}
      {error && <p className="rv-error" role="alert">{error}</p>}
      {handle && <p className="rv-as">as @{handle} · <button type="button" onClick={() => setNaming(true)}><span className="line">change</span></button></p>}
      {naming && (
        <PickHandle
          first={handle}
          onPicked={async () => {
            if (naming !== true) await saveReview(album, naming, "");
            await onChange();
          }}
          onClose={() => setNaming(null)}
        />
      )}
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
export default function Reviews({ album }) {
  const user = useAccount();
  const client = useQueryClient();
  const { data, isError, fetchNextPage, hasNextPage, isFetchingNextPage } = useReviews(album);
  const isIn = isSample || Boolean(user);
  const refresh = () => client.invalidateQueries({ queryKey: ["reviews", keyOf(album)] });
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
            {isIn ? (
              <Yours key={keyOf(album)} album={album} handle={summary.handle} mine={summary.mine} onChange={refresh} />
            ) : (
              <div className="rv-yours">
                <h3>What did you think?</h3>
                <p className="rv-why">Rating is free. All you need is an email.</p>
                <Account label="sign in to rate it" />
              </div>
            )}
          </div>
          <div className="rv-list">
            {reviews.length === 0 ? (
              <p className="rv-none">No reviews yet. One good line is all it takes.</p>
            ) : (
              <ul>{reviews.map((review) => <Review key={review.id} review={review} canReport={isIn} />)}</ul>
            )}
            {hasNextPage && <button type="button" className="rv-more" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>{isFetchingNextPage ? "loading…" : "more reviews"}</button>}
            <p className="rv-rules">Be honest, not hateful. No links. <Link to="/privacy" className="line">How reviews work</Link></p>
          </div>
        </div>
      )}
    </section>
  );
}
