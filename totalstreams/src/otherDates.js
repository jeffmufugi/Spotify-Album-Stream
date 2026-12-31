import { dcShows, tours } from "./charts.json";
import { toShow } from "./savedShows";
import { withVenues } from "./tour";

// An artist's upcoming shows, from the page that opened one (`dates`) or else from the lists on Discover.
export const otherDates = ({ artistId, artist, image, dates }) => {
  const isTheirs = (tour) => tour.artistId === artistId;
  const all = dates ?? withVenues(tours.find(isTheirs) ?? { total: 0, dates: [] }, dcShows.find(isTheirs)?.dates ?? []).dates;
  return all.map((date) => toShow(date, { artistId, artist, image })).sort((a, b) => new Date(a.at) - new Date(b.at));
};
