import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Arrow from "./Arrow";
import { cityNear, FILTERS, firstFew, mergeEvents, sayPrice, siteOf } from "./events";
import { fetchEvents } from "./eventStore";
import { showDay, showTime } from "./tour";
import "./NearYou.css";

const FEW = 8;

// Smaller shows and parties around the place chosen for tours, the soonest first. Each opens on the site that has it.
export default function NearYou({ area }) {
  const city = cityNear(area);
  const { data } = useQuery({
    queryKey: ["events", city],
    queryFn: () => fetchEvents(city),
    enabled: Boolean(city),
    staleTime: 30 * 60 * 1000,
  });
  const [filter, setFilter] = useState("Smaller");
  const [isLong, setLong] = useState(false);
  if (!city || !data) return null;

  const all = mergeEvents(data.picks, data.listed);
  const filters = Object.keys(FILTERS).filter((name) => all.some(FILTERS[name]));
  if (filters.length === 0) return null;
  const chosen = filters.includes(filter) ? filter : filters[0];
  const events = all.filter(FILTERS[chosen]);
  const shown = isLong ? events : firstFew(events, FEW);

  return (
    <section className="hp-section ap-tracks hp-songs tour near">
      <h2 className="tour-title">Small shows &amp; parties</h2>
      <p className="ap-hint">Around {city}, soonest first</p>
      {filters.length > 1 && (
        <div className="hp-genres" role="group" aria-label="Kind of event">
          {filters.map((name) => (
            <button key={name} type="button" aria-pressed={name === chosen} onClick={() => setFilter(name)}>{name}</button>
          ))}
        </div>
      )}
      <ol style={{ "--rows": Math.ceil(shown.length / 2) }}>
        {shown.map((event) => {
          const { id, title, url, at, venue, kind } = event;
          const facts = [showTime(at), venue, event.city !== city && event.city].filter(Boolean);
          const price = sayPrice(event);
          return (
            <li key={id} className="ap-track">
              <time className="tour-day" dateTime={at.slice(0, 10)}>{showDay(at)}</time>
              <div className="ap-row">
                <span className="ap-name">
                  <a href={url} target="_blank" rel="noreferrer" className="ap-open line">{title}</a>
                  <span className="ap-by">{facts.join(", ")}</span>
                </span>
                <span className="tour-count">
                  {(price || kind === "party") && <span className="ap-streams">{[kind === "party" && "Party", price].filter(Boolean).join(" · ")}</span>}
                  <span className="near-site">{siteOf(url)} <Arrow /></span>
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      {events.length > FEW && (
        <button type="button" className="tour-all" data-fold aria-expanded={isLong} onClick={() => setLong(!isLong)}><span className="line">show {isLong ? "less" : `all ${events.length}`}</span></button>
      )}
    </section>
  );
}
