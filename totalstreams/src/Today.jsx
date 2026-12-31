import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import Arrow from "./Arrow";
import { findReleases, spreadOut } from "./feed";
import { lastSeen } from "./lastVisit";
import { MOST_ARTISTS } from "./NewForYou";
import { usePlaylists } from "./playlistStore";
import { savedSongs } from "./taste";
import { knownArtists, sameSize, savedArtists, useFollowed, withCounts } from "./yourArtists";

const HOUR = 60 * 60 * 1000;
const plural = (number, word) => `${number} ${word}${number === 1 ? "" : "s"}`;

function Item({ to, images, kind, ask }) {
  return (
    <Link to={to}>
      <span className="td-pics" aria-hidden="true">{images.map((image) => <img key={image} src={image} alt="" />)}</span>
      <span className="td-text">
        <span className="td-kind">{kind}</span>
        <span className="td-ask">{ask}</span>
      </span>
      <Arrow />
    </Link>
  );
}

// What their artists put out since they last opened their page, or the latest of it.
function Artists() {
  const followed = useFollowed();
  const { playlists } = usePlaylists();
  const [seen] = useState(() => lastSeen());
  // In the order their page has them, so both share one lookup.
  const known = useMemo(
    () => withCounts(followed, savedArtists(savedSongs(playlists))).filter(({ id }) => id).slice(0, MOST_ARTISTS),
    [followed, playlists]
  );
  const { data = [] } = useQuery({
    queryKey: ["yourReleases", known.map(({ id }) => id).sort().join()],
    queryFn: () => findReleases(known),
    staleTime: HOUR,
    retry: false,
    enabled: known.length > 0,
  });
  if (known.length === 0) {
    return <Item to="/you" images={knownArtists.slice(0, 2).map(({ image }) => sameSize(image))} kind="Make it yours" ask="Pick your artists" />;
  }
  const out = spreadOut(data, known).filter(({ at }) => new Date(at) <= Date.now());
  const fresh = seen ? out.filter(({ at }) => new Date(at) > seen) : [];
  const shown = fresh.length > 0 ? fresh : out;
  const images = shown.length > 0 ? shown.slice(0, 2).map(({ image }) => image.replace("640x640bb", "160x160bb")) : known.slice(0, 2).map(({ image }) => sameSize(image)).filter(Boolean);
  const kind = fresh.length > 0 ? `${plural(fresh.length, "new release")} since you last looked` : "New from your artists";
  return <Item to="/you" images={images} kind={kind} ask={shown[0] ? `${shown[0].name} by ${shown[0].by.name}` : "See what's new"} />;
}

// One slim line under Discover's album: the visitor's artists.
export default function Today() {
  return (
    <section className="td" aria-label="Today">
      <Artists />
    </section>
  );
}
