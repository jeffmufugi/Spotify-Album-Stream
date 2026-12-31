import { appleSearch } from "./appleMusic";
import Arrow from "./Arrow";
import { PopUpLink } from "./Reader";
import SaveShow from "./SaveShow";
import { toShow } from "./savedShows";
import tapSpot from "./tapSpot";
import { dcShows } from "./charts.json";
import { FEWEST_SHOWS, isNear, showDay, withVenues } from "./tour";
import useAppleSongs from "./useAppleSongs";
import useArea from "./useArea";
import useShowPopUp from "./useShowPopUp";

const MOST = 5; // Posters

// An artist's next shows, as posters: the ones near DC, or wherever the visitor chose on Discover, then
// the soonest. Spotify only gives the next four, so the DC venues' calendars add theirs, which link to
// the venue. Each opens in the pop-up. The link to them all asks for the bubble (`onListen`), which leads
// to them on Spotify or Apple Music.
export default function TourDates({ artistId, artist, image, photos, tour, tracks, onListen }) {
  const { area } = useArea([]);
  const listed = withVenues(tour, dcShows.find((local) => local.artistId === artistId)?.dates ?? []);
  const total = Math.max(listed.total, listed.dates.length);
  const dates = listed.dates
    .map((date) => ({ ...date, near: isNear(date, area) }))
    .sort((a, b) => b.near - a.near || new Date(a.at) - new Date(b.at))
    .slice(0, MOST);
  const { data: songs } = useAppleSongs(artist, tracks); // Their songs lead to the right artist on Apple Music

  const shows = dates.map((date, index) => ({
    ...toShow(date, { artistId, artist, image }),
    photo: photos.all[index % photos.all.length],
    dates: listed.dates,
  }));
  const { open, popUp } = useShowPopUp(shows);
  if (dates.length === 0) return null;
  // A single show gets a poster as wide as the page, for the wide photo.
  const pictures = dates.length === 1 && photos.banner ? [photos.banner] : photos.all;

  // Apple gives each show an address that can't be worked out, so it opens the artist's whole list.
  const appleId = songs?.find((song) => song?.artistId)?.artistId;
  const apple = appleId ? `https://music.apple.com/us/concerts/artist/${appleId}` : appleSearch(artist);
  const choose = (label) => (event) => {
    const spot = tapSpot(event);
    if (spot) onListen({ spot, name: artist, label, spotify: event.currentTarget.href, apple });
  };
  const link = (label) => ({ target: "_blank", rel: "noreferrer", onClick: choose(label), "aria-haspopup": "dialog" });

  return (
    <section className="hp-section ap-tracks hp-songs tour">
      <h2 className="tour-title">{total >= FEWEST_SHOWS ? "On tour" : total > 1 ? "Upcoming shows" : "Next show"}</h2>
      {total > dates.length && (
        <p className="ap-hint">
          <a href={`https://open.spotify.com/artist/${artistId}/concerts`} {...link(`See all of ${artist}'s shows`)}>
            <span className="line">See all {total} shows</span>
          </a>
        </p>
      )}
      <ul className="tour-posters" style={{ "--posters": dates.length }}>
        {dates.map(({ id, at, city, venue, near }, index) => (
          <li key={id} className="hp-card">
            <span className="tour-photo">
              <img src={pictures[index % pictures.length]} alt="" width="640" height="800" loading="lazy" decoding="async" />
              {near && <span className="tour-near">{area.name}</span>}
              <time dateTime={at.slice(0, 10)}>{showDay(at)}</time>
            </span>
            <span className="tour-bill">
              <span>
                <PopUpLink url={shows[index].url} onOpen={() => open(shows[index])} className="tour-name ap-open">
                  <span className="line">{city}</span>
                </PopUpLink>
                <span className="hp-by">{venue}</span>
                <span className="tour-tickets">tickets <Arrow /></span>
              </span>
              <SaveShow show={toShow(dates[index], { artistId, artist, image })} />
            </span>
          </li>
        ))}
      </ul>
      {popUp}
    </section>
  );
}
