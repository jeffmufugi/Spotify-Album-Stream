import { useMemo } from "react";
import { Link } from "react-router-dom";
import Arrow from "./Arrow";
import { findShows } from "./feed";
import { PopUpLink } from "./Reader";
import SaveShow from "./SaveShow";
import { toShow } from "./savedShows";
import ShowList from "./ShowList";
import { showDay } from "./tour";
import useArea from "./useArea";
import useShowPopUp from "./useShowPopUp";

const POSTERS = 5;
const MORE = 10;

// Concerts by the artists the visitor follows, near them first: a poster for each artist, then their other
// dates. The ones they save go to their library.
export default function ShowsForYou({ artists }) {
  const { area } = useArea([]);
  const { posters, more } = useMemo(() => {
    const all = findShows(artists, area).map((show) => ({ ...toShow(show, { artistId: show.by.id, artist: show.by.name, image: show.by.image }), near: show.near }));
    const firsts = all.filter((show, index) => all.findIndex(({ artistId }) => artistId === show.artistId) === index);
    const posters = firsts.slice(0, POSTERS);
    return { posters, more: all.filter((show) => !posters.includes(show)).slice(0, MORE) };
  }, [artists, area]);
  const { open, popUp } = useShowPopUp(posters);

  return (
    <section className="hp-section tour yo-shows">
      <h2 className="tour-title">Shows for you</h2>
      {posters.length === 0 ? (
        <p className="yo-since">None of the artists you follow have shows listed right now. <Link to="/"><span className="line">See who&apos;s on tour</span> <Arrow /></Link></p>
      ) : (
        <p className="yo-since">Interested? Tap + to keep a show in your library.</p>
      )}
      {posters.length > 0 && (
        <ul className="tour-posters" style={{ "--posters": posters.length }}>
          {posters.map((show) => (
            <li key={show.artistId} className="hp-card">
              <span className="tour-photo">
                <img src={show.image} alt="" width="640" height="800" loading="lazy" decoding="async" />
                {show.near && <span className="tour-near">{area.name}</span>}
                <time dateTime={show.at.slice(0, 10)}>{showDay(show.at)}</time>
              </span>
              <span className="tour-bill">
                <span>
                  <PopUpLink url={`/artistinfo?id=${show.artistId}`} onOpen={() => open(show)} className="tour-name ap-open"><span className="line">{show.artist}</span></PopUpLink>
                  <span className="hp-by">{show.venue}, {show.city}</span>
                  <PopUpLink className="tour-tickets" url={show.url} onOpen={() => open(show)} aria-label={`Tickets for ${show.artist} at ${show.venue}`}>
                    tickets <Arrow />
                  </PopUpLink>
                </span>
                <SaveShow show={show} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {more.length > 0 && <div className="ap-tracks hp-songs"><ShowList shows={more} /></div>}
      {popUp}
    </section>
  );
}
