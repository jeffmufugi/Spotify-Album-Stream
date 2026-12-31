import { useState } from "react";
import { tinyPhoto } from "./api";
import Arrow from "./Arrow";
import { CITY_CHOICES } from "./bigCities";
import { PopUpLink } from "./Reader";
import SaveShow from "./SaveShow";
import { toShow } from "./savedShows";
import { FEWEST_SHOWS, isNear as isNearby, showDay, upcoming, withVenues } from "./tour";
import useArea, { HOME } from "./useArea";
import useShowPopUp from "./useShowPopUp";

const POSTERS = 5; // The biggest names, with their photo
const SIZE = 10; // The list under them
const MOST_NEAR = 6; // Of those, which leaves room for the biggest tours elsewhere
// The genres scripts/genres.mjs files artists under, in this order.
const GENRES = ["Hip-hop", "R&B", "Pop", "Latin", "Rock & indie", "Country", "Electronic"];
const FEWEST = 2; // A genre with less than this isn't worth a filter
const NAMES = CITY_CHOICES.map(({ name }) => name).sort((a, b) => a.localeCompare(b));

// Venues whose own rules keep their shows off this list (see scripts/dc-shows.mjs).
const ELSEWHERE = [
  ["Jiffy Lube Live", "https://www.ticketmaster.com/jiffy-lube-live-tickets-bristow/venue/172099"],
  ["Capital One Arena", "https://www.capitalonearena.com/events"],
  ["Union Stage and the Howard", "https://www.unionstagepresents.com/the-howard/shows"],
];

// How big a name an artist is: on a real tour first, then by the Wikipedia pages about them.
const fameOf = ({ total, pages = 40 }) => (total >= FEWEST_SHOWS ? 1000 : pages);
const byFame = (a, b) => fameOf(b) - fameOf(a) || bySoonest(a, b);
const bySoonest = (a, b) => new Date(a.next.at) - new Date(b.next.at);
const dayOf = ({ at }) => at.slice(0, 10);

// Adds the shows from the DC venues' own calendars to what Spotify lists.
const withLocal = (tours, local) => {
  const all = new Map(tours.map((tour) => [tour.artistId, { ...tour, ...upcoming(tour) }]));
  for (const { dates, ...artist } of local) {
    const tour = all.get(artist.artistId) ?? { ...artist, total: 0, dates: [] };
    all.set(artist.artistId, { ...tour, ...withVenues(tour, dates) });
  }
  return [...all.values()];
};

const Tickets = ({ show, onOpen }) => (
  <PopUpLink className="tour-tickets" url={show.url} onOpen={onOpen} aria-label={`Tickets for ${show.artist} at ${show.venue}`}>
    tickets <Arrow />
  </PopUpLink>
);
const showOf = ({ next, ...tour }) => toShow(next, tour);

// Artists on tour: the ones playing in the DMV, or wherever the visitor chose, then whoever plays
// next. The buttons narrow it to a genre. Each poster and row opens in the pop-up.
export default function OnTour({ tours, local }) {
  const venues = [...new Set(local.flatMap(({ dates }) => upcoming({ total: 0, dates }).dates.map(({ venue }) => venue)))].sort();
  const { area, venue, estimated, choice, choose } = useArea(venues);
  const [isLong, setLong] = useState(false);
  const [genre, setGenre] = useState("All");
  const everyone = withLocal(tours, local).map((tour) => {
    const near = tour.dates.find((date) =>
      venue ? date.venue === venue : isNearby(date, area)
    );
    return { ...tour, isNear: Boolean(near), next: near || tour.dates[0] };
  });

  const genres = GENRES.filter((name) => everyone.filter((tour) => tour.next && tour.genre === name).length >= FEWEST);
  const chosen = genres.includes(genre) ? genre : "All";
  const all = chosen === "All" ? everyone : everyone.filter((tour) => tour.genre === chosen);
  const near = all.filter(({ isNear }) => isNear).sort(byFame);
  const rest = all.filter(({ isNear, total, next }) => !venue && !isNear && next && (chosen !== "All" || total >= FEWEST_SHOWS));
  const posters = [...near, ...rest.sort(byFame)].slice(0, POSTERS).sort(bySoonest);
  const isLeft = (tour) => !posters.includes(tour);
  const nearLeft = near.filter(isLeft);
  const restLeft = rest.filter(isLeft).sort(bySoonest);
  const count = nearLeft.length + restLeft.length;
  const nearest = isLong ? nearLeft : nearLeft.slice(0, venue ? SIZE : Math.max(MOST_NEAR, SIZE - restLeft.length));
  const artists = [...nearest.sort(bySoonest), ...restLeft].slice(0, isLong ? count : SIZE);

  const { open, popUp } = useShowPopUp([...posters, ...artists].map(showOf));
  if (everyone.filter(({ next }) => next).length < 4) return null;

  return (
    <section className="hp-section ap-tracks hp-songs tour">
      <h2 className="tour-title">On tour</h2>
      <p className="ap-hint">
        <select className="tour-area" aria-label="Show concerts near" value={choice} onChange={(event) => choose(event.target.value)}>
          <option value={HOME.name}>{HOME.name}</option>
          {estimated && <option value="auto">Near me ({estimated.name})</option>}
          <option value="everywhere">Everywhere</option>
          <optgroup label="Around DC">
            {venues.map((name) => <option key={name} value={name}>{name}</option>)}
          </optgroup>
          <optgroup label="Near">
            {NAMES.map((name) => <option key={name} value={name}>{name}</option>)}
          </optgroup>
        </select>
      </p>
      {genres.length > 1 && (
        <div className="hp-genres" role="group" aria-label="Genre">
          {["All", ...genres].map((name) => (
            <button key={name} type="button" aria-pressed={name === chosen} onClick={() => setGenre(name)}>
              {name}
            </button>
          ))}
        </div>
      )}
      {area && near.length === 0 && (
        <p className="tour-none">{chosen === "All" ? "Nothing" : `No ${chosen === "R&B" ? chosen : chosen.toLowerCase()}`} listed {venue ? `at ${venue}` : `near ${area.name}`} yet.{!venue && " These artists play soonest."}</p>
      )}
      <ul className="tour-posters" style={{ "--posters": Math.max(3, posters.length) }}>
        {posters.map(({ artistId, artist, image, next }) => {
          const show = showOf({ artistId, artist, image, next });
          return (
          <li key={artistId} className="hp-card">
            <span className="tour-photo">
              <img src={image} alt="" width="640" height="800" loading="lazy" decoding="async" />
              <time dateTime={dayOf(next)}>{showDay(next.at)}</time>
            </span>
            <span className="tour-bill">
              <span>
                <PopUpLink url={`/artistinfo?id=${artistId}`} onOpen={() => open(show)} className="tour-name ap-open"><span className="line">{artist}</span></PopUpLink>
                <span className="hp-by">{next.venue}, {next.city}</span>
                {next.url && <Tickets show={show} onOpen={() => open(show)} />}
              </span>
              <SaveShow show={show} />
            </span>
          </li>
          );
        })}
      </ul>
      {artists.length > 0 && <ol style={{ "--rows": Math.ceil(artists.length / 2) }}>
        {artists.map(({ artistId, artist, image, total, isNear, next }) => {
          const show = showOf({ artistId, artist, image, next });
          return (
          <li key={artistId} className="ap-track">
            <time className="tour-day" dateTime={dayOf(next)}>{showDay(next.at)}</time>
            <div className="ap-row">
              <img src={tinyPhoto(image)} alt="" width="40" height="40" loading="lazy" decoding="async" />
              <span className="ap-name">
                <PopUpLink url={`/artistinfo?id=${artistId}`} onOpen={() => open(show)} className="ap-open line">{artist}</PopUpLink>
                <span className="ap-by">{next.city}, {next.venue}</span>
              </span>
              <span className="tour-count">
                {total > 0 && <span className="ap-streams">{total} {total === 1 ? "show" : "shows"}</span>}
                {next.url ? (
                  <Tickets show={show} onOpen={() => open(show)} />
                ) : (
                  isNear && <span>near you</span>
                )}
              </span>
            </div>
            <SaveShow show={show} />
          </li>
          );
        })}
      </ol>}
      {!isLong && count > artists.length && (
        <button type="button" className="tour-all" onClick={() => setLong(true)}><span className="line">show all {count + posters.length}</span></button>
      )}
      {area === HOME && !venue && (
        <p className="tour-none tour-elsewhere">
          Not listed here:{" "}
          {ELSEWHERE.map(([name, url], index) => (
            <span key={name}>
              {index > 0 && ", "}
              <a href={url} target="_blank" rel="noreferrer"><span className="line">{name}</span></a>
            </span>
          ))}
        </p>
      )}
      {popUp}
    </section>
  );
}
