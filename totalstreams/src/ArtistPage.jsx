import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import useNear from "./useNear";
import AlbumRow from "./AlbumRow";
import ArtistExtras from "./ArtistExtras";
import Arrow from "./Arrow";
import FlipNumber from "./FlipNumber";
import MenuBar from "./Menu";
import sp from "./assets/sp.png";
import "./AlbumPage.css";
import "./Home.css";

const BILLION = 1e9;

const idOf = (uri) => uri?.split(":").pop();

// Spotify gives dates in two shapes: a full string, or separate numbers.
const dateOf = ({ isoString, year, month = 1, day = 1 }) => isoString ?? new Date(Date.UTC(year, month - 1, day)).toISOString();

const toAlbums = (albums, artist) =>
  (albums?.items ?? []).map(({ releases }) => {
    const release = releases.items[0];
    return {
      albumId: release.id,
      name: release.name,
      artist,
      image: release.coverArt.sources[0]?.url,
      type: release.type,
      year: release.date.year,
      date: dateOf(release.date),
      precision: release.date.precision,
    };
  });

// The newest release. Spotify may list the same album twice, so prefer the copy from the
// album list, which has the full date.
const toLatest = (release, albums, artist) => {
  if (!release?.id) return null;
  const listed = albums.find(({ albumId, name }) => albumId === release.id || name === release.name);
  return (
    listed ?? {
      albumId: release.id,
      name: release.name,
      artist,
      image: release.coverArt?.sources?.[0]?.url,
      type: release.type,
      year: release.date?.year,
    }
  );
};

const fetchArtist = async ({ queryKey: [, artistId] }) => {
  const { artist } = (await getJson(`/api/artistoverview?id=${artistId}`)).data;
  const { name } = artist.profile;
  const albums = toAlbums(artist.discography.albums, name);
  return {
    name,
    monthlyListeners: artist.stats.monthlyListeners ?? 0,
    image: artist.visuals.avatarImage?.sources?.[0]?.url,
    topTracks: (artist.discography.topTracks?.items ?? []).map(({ uid, track }) => ({
      key: uid ?? track.id,
      name: track.name,
      albumId: idOf(track.album?.uri),
      streams: Number(track.playcount) || 0,
    })).sort((a, b) => b.streams - a.streams), // Spotify orders them by recent popularity
    albums,
    latest: toLatest(artist.discography.latest, albums, name),
    cities: (artist.stats.topCities?.items ?? []).slice(0, 5).map((place) => ({
      name: place.city,
      country: place.country,
      listeners: place.numberOfListeners,
    })),
    albumCount: artist.discography.albums?.totalCount ?? 0,
  };
};

export default function ArtistPage() {
  const artistId = new URLSearchParams(useLocation().search).get("id");
  const { data: artist, error } = useQuery({
    queryKey: ["artistOverview", artistId],
    queryFn: fetchArtist,
    enabled: !!artistId,
  });

  // The overview only includes the 10 newest albums. When there are more, ask for the full
  // list once the visitor scrolls to the end of those.
  const [end, nearEnd] = useNear(artistId);
  const { data: allAlbums } = useQuery({
    queryKey: ["artistAlbums", artistId],
    queryFn: async () => {
      const { data } = await getJson(`/api/artistalbums?id=${artistId}`);
      return toAlbums(data.artist.discography.albums, artist.name);
    },
    enabled: nearEnd && !!artist && artist.albumCount > artist.albums.length,
  });

  if (!artist) {
    const failed = !artistId || error;
    return (
      <div className="ap">
        <p className="ap-message" role={failed ? "alert" : "status"}>
          {!artistId ? "No artist selected." : error ? "Couldn't load this artist. Please try again later." : "Loading…"}
          {failed && <Link to="/search">Search for an artist</Link>}
        </p>
        <MenuBar />
      </div>
    );
  }

  const { name, monthlyListeners, image, topTracks } = artist;
  const albums = allAlbums?.length ? allAlbums : artist.albums;
  const albumById = new Map(albums.map((album) => [album.albumId, album]));

  return (
    <div className="ap hp">
      <main>
        <div className="ap-main">
          <div className="ap-info">
            <p className="ap-kind">
              <span className="txtx1 is-plain">Artist</span>
            </p>
            <h1 className={`ap-title ${name.length > 28 ? "is-medium" : ""}`}>{name}</h1>

            <section className="ap-total">
              <div>
                <h2>Monthly listeners:</h2>
                <p><FlipNumber value={monthlyListeners} /></p>
              </div>
              <a className="ap-spotify" href={`https://open.spotify.com/artist/${artistId}`} target="_blank" rel="noreferrer">
                <img src={sp} alt="Open on Spotify" />
              </a>
            </section>

            {topTracks.length > 0 && (
              <section className="ap-tracks is-airy">
                <h2>Top songs:</h2>
                <ol style={{ "--rows": Math.ceil(topTracks.length / 2) }} className={topTracks.length > 1 ? "" : "is-single"}>
                  {topTracks.map((track, index) => (
                    <li key={track.key}>
                      <Link to={`/album?id=${track.albumId}`} state={albumById.get(track.albumId)}>
                        <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>
                        <span className="ap-name">
                          {track.name}
                          {track.streams >= BILLION && (
                            <span className="ae-billion">{Math.floor(track.streams / BILLION)}B+</span>
                          )}
                        </span>
                        <span className="ap-streams"><FlipNumber value={track.streams} delay={index * 35} /></span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <ArtistExtras cities={artist.cities} latest={artist.latest} />

            <div className="ap-links">
              <Link to="/search">
                <span>find another artist</span>
                <Arrow />
              </Link>
            </div>
          </div>

          <div className="ap-cover">{image && <img src={image} alt={name} width="640" height="640" />}</div>
        </div>

        {albums.length > 0 && <AlbumRow title="Albums" albums={albums} grid />}
        <div ref={end} />
      </main>
      <footer className="ap-footer">
        Thank you for visiting. <br />
        © 2025 Mufugi LLC. All rights reserved.
      </footer>
      <MenuBar />
    </div>
  );
}
