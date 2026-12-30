import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { banMember, explain, fetchModeration, isSample, judgeReview, REASONS, setBlockedWords } from "./reviewStore";
import Stars from "./Stars";

const showDate = (at) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" });

// On the admin page: reviews people reported, who is banned, and the words nobody can post.
export default function Moderation() {
  const client = useQueryClient();
  const { data, isError } = useQuery({ queryKey: ["moderation"], queryFn: fetchModeration, staleTime: 60 * 1000, gcTime: 0 });
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState(null);
  const act = async (action) => {
    setError(null);
    try {
      await action();
      await Promise.all([client.invalidateQueries({ queryKey: ["moderation"] }), client.invalidateQueries({ queryKey: ["reviews"] })]);
      return true;
    } catch (problem) {
      setError(explain(problem));
      return false;
    }
  };
  if (!data) return isError ? <section className="ad-people"><h2 data-nav="Reviews">Reviews</h2><p className="ad-none">Couldn&apos;t load the reviews.</p></section> : null;
  const typed = draft ?? data.words.join(", ");
  const saveWords = async (event) => {
    event.preventDefault();
    const words = [...new Set(typed.toLowerCase().split(/[,\n]/).map((word) => word.trim()).filter(Boolean))];
    if (await act(() => setBlockedWords(words))) setDraft(null);
  };
  return (
    <section className="ad-people ad-reviews">
      <h2 data-nav="Reviews">Reviews</h2>
      <p className="ad-none">{data.total.toLocaleString("en-US")} ratings, {data.written.toLocaleString("en-US")} with a review.{isSample && " Made-up for now."} Three reports hide a review until you decide.</p>
      {error && <p role="alert">{error}</p>}
      <div className="ad-judge">
        <div>
          <h3>Reported</h3>
          {data.reported.length === 0 && <p className="ad-none">Nothing to look at.</p>}
          <ul>
            {data.reported.map((review) => (
              <li key={review.id}>
                <p><strong>@{review.handle}</strong> <Stars stars={review.stars} /></p>
                <p className="ad-said">{review.words}</p>
                <p className="ad-none">
                  {[[review.album, review.artist].filter(Boolean).join(" · "), showDate(review.at), `${review.reports} ${review.reports === 1 ? "report" : "reports"}: ${review.why.map((why) => REASONS[why] ?? why).join(", ").toLowerCase()}`].join(" · ")}
                  {review.state === "hidden" && " · hidden now"}
                </p>
                <p className="ad-choices">
                  <button type="button" onClick={() => act(() => judgeReview(review.id, "checked"))}><span className="line">{review.state === "hidden" ? "show it" : "keep it"}</span></button>
                  {review.state !== "hidden" && <button type="button" onClick={() => act(() => judgeReview(review.id, "hidden"))}><span className="line">hide it</span></button>}
                  {!review.banned && <button type="button" onClick={() => act(() => banMember(review.handle, true))}><span className="line">ban @{review.handle}</span></button>}
                </p>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Banned</h3>
          {data.banned.length === 0 && <p className="ad-none">Nobody. Banned people can&apos;t post, and their ratings and reviews stop showing.</p>}
          <ul>
            {data.banned.map((handle) => <li key={handle} className="ad-choices"><strong>@{handle}</strong><button type="button" onClick={() => act(() => banMember(handle, false))}><span className="line">let back in</span></button></li>)}
          </ul>
          <form onSubmit={saveWords}>
            <h3><label htmlFor="blocked-words">Words nobody can post</label></h3>
            <textarea id="blocked-words" rows={3} spellCheck={false} placeholder="separate, them, with commas" value={typed} onChange={(event) => setDraft(event.target.value)} />
            <p className="ad-choices"><button type="submit" disabled={draft === null}><span className="line">save words</span></button></p>
          </form>
        </div>
      </div>
    </section>
  );
}
