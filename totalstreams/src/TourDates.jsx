import { appleSearch } from "./appleMusic";
import Arrow from "./Arrow";
import SaveShow from "./SaveShow";
import { toShow } from "./savedShows";
import tapSpot from "./tapSpot";
import { FEWEST_SHOWS, showDay, upcoming } from "./tour";
import useAppleSongs from "./useAppleSongs";

// An artist's next shows. Each one, and the link to them all, asks for the bubble (`onListen`),
// which leads to the tickets on Spotify or Apple Music.
export default function TourDates({ artistId, artist, image, tour, tracks, onListen }) {
  const { total, dates } = upcoming(tour);
  const { data: songs } = useAppleSongs(artist, tracks); // Their songs lead to the right artist on Apple Music
  if (dates.length === 0) return null;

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
      <h2>{total >= FEWEST_SHOWS ? "On tour:" : total > 1 ? "Upcoming shows:" : "Next show:"}</h2>
      <p className="ap-hint">
        {total > dates.length ? (
          <a href={`https://open.spotify.com/artist/${artistId}/concerts`} {...link(`See all of ${artist}'s shows`)}>
            <span className="line">See all {total} shows</span>
          </a>
        ) : (
          "Shows listed on Spotify"
        )}
      </p>
      <ol style={{ "--rows": Math.ceil(dates.length / 2) }}>
        {dates.map(({ id, at, city, venue }) => (
          <li key={id} className="ap-track">
            <time className="tour-day" dateTime={at.slice(0, 10)}>{showDay(at)}</time>
            <div className="ap-row">
              <span className="ap-name">
                <a href={`https://open.spotify.com/concert/${id}`} {...link(`Tickets for ${artist} in ${city}`)} className="ap-open line">
                  {city}
                </a>
                <span className="ap-by">{venue}</span>
              </span>
              <span className="tour-tickets">tickets <Arrow /></span>
            </div>
            <SaveShow show={toShow({ id, at, city, venue }, { artistId, artist, image })} />
          </li>
        ))}
      </ol>
    </section>
  );
}
