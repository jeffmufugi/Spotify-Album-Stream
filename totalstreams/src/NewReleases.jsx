import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { largeCover } from "./api";
import { songKey } from "./appleMusic";
import Arrow from "./Arrow";
import ArtistLinks from "./ArtistLinks";
import { mix, newReleases, trending, trendingSongs } from "./charts.json";
import { findNewSongs } from "./feed";
import PlayRelease from "./PlayRelease";
import { sayCount } from "./ratingWords";
import { hasReviews } from "./reviewStore";
import { useReviews } from "./Reviews";
import { toSong } from "./songPool";
import Stars from "./Stars";
import { showDay } from "./tour";
import useNear from "./useNear";
import "./NewReleases.css";

const SIZE = 6;
// Without the ones at the top of the page.
const titleOf = ({ name, artist }) => `${songKey(name)} ${artist}`; // Some albums are out more than once
const onTop = new Set(trending.map(titleOf));
const shown = newReleases.filter((album) => !onTop.has(titleOf(album))).slice(0, SIZE);
const known = new Map([...mix, ...trendingSongs].filter(({ apple }) => apple?.preview).map((song) => [song.albumId, toSong(song)]));
const unknown = shown.filter(({ albumId }) => !known.has(albumId));

// What everyone gave the album, which leads to where the visitor can rate it.
const Rating = ({ album, isNear }) => {
  const { data } = useReviews(isNear ? album : null);
  const { count = 0, average, mine } = data?.pages[0] ?? {};
  const stars = mine?.stars ?? (count > 0 ? Math.round(average) : null);
  return (
    <Link to={`/album?id=${album.albumId}`} state={album} className="nr-rate" aria-label={`Rate ${album.name}`}>
      {stars && <Stars stars={stars} />}
      <span className="line">{mine ? "your rating" : count > 0 ? sayCount(count) : "rate it first"}</span> <Arrow />
    </Link>
  );
};

// The latest albums that aren't already at the top of Discover, to hear and rate.
export default function NewReleases({ preview }) {
  const [near, isNear] = useNear("new-releases");
  const { data: found = {} } = useQuery({
    queryKey: ["newReleaseSongs", unknown.map(({ albumId }) => albumId).join()],
    queryFn: () => findNewSongs(unknown),
    enabled: isNear && unknown.length > 0,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  const songOf = ({ albumId }) => known.get(albumId) ?? found[albumId];
  const player = preview.from(shown.map(songOf).filter(Boolean));

  return (
    <section className="hp-section nr" ref={near}>
      <h2 className="tour-title">New releases</h2>
      <ul>
        {shown.map((album) => (
          <li key={album.albumId} className="hp-card">
            <span className="nr-cover">
              <img src={largeCover(album.image)} alt="" width="640" height="640" loading="lazy" decoding="async" />
              <span className="tour-near">{showDay(new Date(album.date).toISOString().slice(0, 10))}</span>
              {songOf(album) && <PlayRelease song={songOf(album)} preview={player} />}
            </span>
            <Link to={`/album?id=${album.albumId}`} state={album} className="tour-name ap-open"><span className="line">{album.name}</span></Link>
            <span className="hp-by"><ArtistLinks name={album.artist} id={album.artistId} /></span>
            {hasReviews && <Rating album={album} isNear={isNear} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
