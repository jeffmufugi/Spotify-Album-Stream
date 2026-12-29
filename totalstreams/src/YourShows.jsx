import { Link } from "react-router-dom";
import { tinyPhoto } from "./api";
import Arrow from "./Arrow";
import SaveShow from "./SaveShow";
import { useSavedShows } from "./savedShows";
import { countdown, showDay } from "./tour";

const Shows = ({ shows }) => (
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

// The concerts the visitor saved, counting down to each. A show stays until the day after. Until there
// are any, it offers `ideas`.
export default function YourShows({ ideas }) {
  const shows = useSavedShows()
    .filter(({ at }) => new Date(at) > Date.now() - 24 * 60 * 60 * 1000)
    .sort((a, b) => new Date(a.at) - new Date(b.at));

  return (
    <div className="ap-tracks hp-songs tour">
      {shows.length === 0 && <p className="yo-empty">Tap + to count down to a show here. {ideas.length > 0 && "Coming up:"}</p>}
      <Shows shows={shows.length > 0 ? shows : ideas} />
    </div>
  );
}
