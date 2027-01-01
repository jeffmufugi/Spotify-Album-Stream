import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { EVENT_CITIES, sayPrice, siteOf } from "./events";
import { addPick, fetchPicks, removePick } from "./eventStore";
import { explain } from "./reviewStore";
import { showDay, showTime } from "./tour";

const CITIES = EVENT_CITIES.map(({ name }) => name);

// On the admin page: small events picked by hand, which show on Discover until they've been.
export default function EventPicks() {
  const client = useQueryClient();
  const { data, isError } = useQuery({ queryKey: ["picks"], queryFn: fetchPicks, staleTime: 60 * 1000, gcTime: 0, retry: false });
  const [error, setError] = useState(null);
  const [isBusy, setBusy] = useState(false);
  const act = async (action) => {
    setError(null);
    setBusy(true);
    try {
      await action();
      await Promise.all([client.invalidateQueries({ queryKey: ["picks"] }), client.invalidateQueries({ queryKey: ["events"] })]);
      return true;
    } catch (problem) {
      setError(explain(problem));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const add = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const { price, ...rest } = Object.fromEntries(new FormData(form));
    if (await act(() => addPick({ ...rest, price: price === "" ? null : Number(price) }))) form.reset();
  };
  return (
    <section className="ad-people ad-reviews">
      <h2 data-nav="Events">Local events</h2>
      <p className="ad-none">Small shows and parties for Discover. Only add ones that are open to the public, and leave out home addresses. Adding the same link again changes it.</p>
      {error && <p role="alert">{error}</p>}
      <div className="ad-judge">
        <div>
          <h3>Coming up</h3>
          {isError && <p className="ad-none">Couldn&apos;t load them. Has supabase/events.sql been run?</p>}
          {data?.length === 0 && <p className="ad-none">None yet.</p>}
          <ul>
            {data?.map((pick) => (
              <li key={pick.id}>
                <p><a href={pick.url} target="_blank" rel="noreferrer" className="line">{pick.title}</a></p>
                <p className="ad-none">{[`${showDay(pick.at)} ${showTime(pick.at)}`.trim(), pick.venue, pick.city, sayPrice(pick), siteOf(pick.url)].filter(Boolean).join(" · ")}</p>
                <p className="ad-choices"><button type="button" disabled={isBusy} onClick={() => act(() => removePick(pick.id))}><span className="line">remove</span></button></p>
              </li>
            ))}
          </ul>
        </div>
        <form className="ad-event" onSubmit={add}>
          <h3>Add one</h3>
          <label>Link<input name="url" type="url" required maxLength={500} pattern="https://.+" placeholder="https://partiful.com/e/…" /></label>
          <label>Name<input name="title" required maxLength={120} /></label>
          <label>Starts<input name="at" type="datetime-local" required /></label>
          <label>Venue or neighborhood<input name="venue" required maxLength={100} /></label>
          <label>City<select name="city">{CITIES.map((name) => <option key={name}>{name}</option>)}</select></label>
          <label>Kind<select name="kind"><option value="party">Party</option><option value="show">Show</option></select></label>
          <label>Lowest price in dollars<input name="price" type="number" min="0" max="9999" step="0.01" placeholder="0 if free, empty if unknown" /></label>
          <p className="ad-choices"><button type="submit" disabled={isBusy}><span className="line">add event</span></button></p>
        </form>
      </div>
    </section>
  );
}
