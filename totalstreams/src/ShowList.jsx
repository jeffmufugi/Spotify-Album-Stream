import { Link } from "react-router-dom";
import { tinyPhoto } from "./api";
import Arrow from "./Arrow";
import SaveShow from "./SaveShow";
import { countdown, showDay } from "./tour";

// Concerts line by line, counting down to each.
export default function ShowList({ shows }) {
  return (
    <ol style={{ "--rows": Math.ceil(shows.length / 2) }} className={shows.length > 1 ? undefined : "is-single"}>
      {shows.map((show) => (
        <li key={show.id} className="ap-track">
          <time className="tour-day" dateTime={show.at.slice(0, 10)}>{showDay(show.at)}</time>
          <div className="ap-row">
            <img src={tinyPhoto(show.image)} alt="" width="40" height="40" loading="lazy" decoding="async" />
            <span className="ap-name">
              <Link to={`/artistinfo?id=${show.artistId}`} className="ap-open line">{show.artist}</Link>
              <span className="ap-by">{show.city}, {show.venue}</span>
            </span>
            <span className="tour-count">
              <span className="ap-streams">{countdown(show.at)}</span>
              <a className="tour-tickets" href={show.url} target="_blank" rel="noreferrer" aria-label={`Tickets for ${show.artist} at ${show.venue}`}>
                tickets <Arrow />
              </a>
            </span>
          </div>
          <SaveShow show={show} />
        </li>
      ))}
    </ol>
  );
}
