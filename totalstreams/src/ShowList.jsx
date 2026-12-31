import { tinyPhoto } from "./api";
import Arrow from "./Arrow";
import { PopUpLink } from "./Reader";
import SaveShow from "./SaveShow";
import { countdown, showDay } from "./tour";
import useShowPopUp from "./useShowPopUp";

// Concerts line by line, counting down to each. They open in the pop-up.
export default function ShowList({ shows }) {
  const { open, popUp } = useShowPopUp(shows);
  return (
    <>
    <ol style={{ "--rows": Math.ceil(shows.length / 2) }} className={shows.length > 1 ? undefined : "is-single"}>
      {shows.map((show) => (
        <li key={show.id} className="ap-track">
          <time className="tour-day" dateTime={show.at.slice(0, 10)}>{showDay(show.at)}</time>
          <div className="ap-row">
            <img src={tinyPhoto(show.image)} alt="" width="40" height="40" loading="lazy" decoding="async" />
            <span className="ap-name">
              <PopUpLink url={`/artistinfo?id=${show.artistId}`} onOpen={() => open(show)} className="ap-open line">{show.artist}</PopUpLink>
              <span className="ap-by">{show.city}, {show.venue}</span>
            </span>
            <span className="tour-count">
              <span className="ap-streams">{countdown(show.at)}</span>
              <PopUpLink className="tour-tickets" url={show.url} onOpen={() => open(show)} aria-label={`Tickets for ${show.artist} at ${show.venue}`}>
                tickets <Arrow />
              </PopUpLink>
            </span>
          </div>
          <SaveShow show={show} />
        </li>
      ))}
    </ol>
    {popUp}
    </>
  );
}
