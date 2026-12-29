import { Link } from "react-router-dom";
import { tinyPhoto } from "./api";
import Arrow from "./Arrow";
import { CITY_CHOICES, kmBetween } from "./bigCities";
import SaveShow from "./SaveShow";
import { toShow } from "./savedShows";
import { FEWEST_SHOWS, showDay, upcoming } from "./tour";
import useArea, { HOME } from "./useArea";

const SIZE = 20;
const MOST_NEAR = 14; // Leaves room for the biggest tours elsewhere
const NEAR = 110; // Kilometers, about 70 miles: Baltimore is near DC, Philadelphia isn't
const NAMES = CITY_CHOICES.map(({ name }) => name).sort((a, b) => a.localeCompare(b));

const bySoonest = (a, b) => new Date(a.next.at) - new Date(b.next.at);
const dayOf = ({ at }) => at.slice(0, 10);

// Adds the shows from the DC venues' own calendars to what Spotify lists.
const withLocal = (tours, local) => {
  const all = new Map(tours.map((tour) => [tour.artistId, { ...tour, ...upcoming(tour) }]));
  for (const { dates, ...artist } of local) {
    const tour = all.get(artist.artistId) ?? { ...artist, total: 0, dates: [] };
    const more = upcoming({ total: 0, dates }).dates.filter((date) => !tour.dates.some((other) => dayOf(other) === dayOf(date)));
    all.set(artist.artistId, { ...tour, dates: [...tour.dates, ...more] });
  }
  return [...all.values()];
};

// Artists on tour: the ones playing in the DMV, or wherever the visitor chose, then whoever plays
// next. Each row opens the artist's page.
export default function OnTour({ tours, local }) {
  const { area, estimated, choice, choose } = useArea();
  const all = withLocal(tours, local).map((tour) => {
    const near = area && tour.dates.find((date) => date.lat !== undefined && kmBetween(date, area) < NEAR);
    return { ...tour, isNear: Boolean(near), next: near || tour.dates[0] };
  });
  // The biggest tours get a place first, however far ahead they come.
  const near = all
    .filter(({ isNear }) => isNear)
    .sort((a, b) => (b.total >= FEWEST_SHOWS) - (a.total >= FEWEST_SHOWS) || bySoonest(a, b))
    .slice(0, MOST_NEAR)
    .sort(bySoonest);
  const rest = all.filter(({ isNear, total, next }) => !isNear && next && total >= FEWEST_SHOWS).sort(bySoonest);
  const artists = [...near, ...rest].slice(0, SIZE);
  if (artists.length < 4) return null;

  return (
    <section className="hp-section ap-tracks hp-songs tour">
      <h2>On tour:</h2>
      <p className="ap-hint">
        From Spotify and The Anthem ·{" "}
        <select className="tour-area" aria-label="Show concerts near" value={choice} onChange={(event) => choose(event.target.value)}>
          <option value={HOME.name}>{HOME.name}</option>
          {estimated && <option value="auto">Near me ({estimated.name})</option>}
          <option value="everywhere">Everywhere</option>
          <optgroup label="Near">
            {NAMES.map((name) => <option key={name} value={name}>{name}</option>)}
          </optgroup>
        </select>
      </p>
      {area && near.length === 0 && (
        <p className="tour-none">Nothing listed near {area.name} yet. These artists play soonest.</p>
      )}
      <ol style={{ "--rows": Math.ceil(artists.length / 2) }}>
        {artists.map(({ artistId, artist, image, total, isNear, next }) => (
          <li key={artistId} className="ap-track">
            <time className="tour-day" dateTime={dayOf(next)}>{showDay(next.at)}</time>
            <div className="ap-row">
              <img src={tinyPhoto(image)} alt="" width="40" height="40" loading="lazy" decoding="async" />
              <span className="ap-name">
                <Link to={`/artistinfo?id=${artistId}`} className="ap-open line">{artist}</Link>
                <span className="ap-by">{next.city}, {next.venue}</span>
              </span>
              <span className="tour-count">
                {total > 0 && <span className="ap-streams">{total} {total === 1 ? "show" : "shows"}</span>}
                {next.url ? (
                  <a className="tour-tickets" href={next.url} target="_blank" rel="noreferrer" aria-label={`Tickets for ${artist} at ${next.venue}`}>
                    tickets <Arrow />
                  </a>
                ) : (
                  isNear && <span>near you</span>
                )}
              </span>
            </div>
            <SaveShow show={toShow(next, { artistId, artist, image })} />
          </li>
        ))}
      </ol>
    </section>
  );
}
