import { Fragment } from "react";
import { Link } from "react-router-dom";
import { mix, newReleases, topAlbums, topSongs, trending, trendingSongs } from "./charts.json";

// For songs and albums saved before their artist's ID was kept with them.
const known = new Map([...mix, ...topSongs, ...topAlbums, ...newReleases, ...trending, ...trendingSongs].map(({ artist, artistId }) => [artist, artistId]));

// Artist names leading to their pages. Give it a list of `artists` ({ name, id }), or one `name` and `id`.
// An artist without an ID leads to a search for them instead.
export default function ArtistLinks({ artists, name, id, className = "" }) {
  const list = artists ?? (name ? [{ name, id }] : []);
  return (
    <span className={`ap-by ${className}`}>
      {list.map((artist, index) => {
        const artistId = artist.id ?? known.get(artist.name);
        return (
          <Fragment key={artist.name}>
            {index > 0 && ", "}
            <Link className="line" to={artistId ? `/artistinfo?id=${artistId}` : `/search?q=${encodeURIComponent(artist.name)}`}>{artist.name}</Link>
          </Fragment>
        );
      })}
    </span>
  );
}
