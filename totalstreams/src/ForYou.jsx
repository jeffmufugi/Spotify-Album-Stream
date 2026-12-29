import { useState } from "react";
import { Link } from "react-router-dom";
import AlbumRow from "./AlbumRow";
import { setCurrent, usePlaylists } from "./playlistStore";
import { newReleases, topAlbums } from "./charts.json";
import { getRecentAlbums } from "./recentAlbums";

const FULL = 9; // Cards that fill the row

// The visitor's own playlists and the albums they opened last, then albums by the same artists to
// fill the row. New visitors have neither, so they don't see it.
export default function ForYou() {
  const { playlists } = usePlaylists();
  const [albums] = useState(getRecentAlbums);
  const filled = playlists.filter(({ songs }) => songs.length > 0).reverse();
  if (filled.length + albums.length === 0) return null;

  const artists = new Set([...filled.flatMap(({ songs }) => songs), ...albums].map(({ artist }) => artist));
  const known = new Map([...albums, ...topAlbums, ...newReleases].map((album) => [album.albumId, album]));
  const others = [...known.values()].slice(albums.length).sort((a, b) => artists.has(b.artist) - artists.has(a.artist));
  const cards = [...albums, ...others.slice(0, Math.max(0, FULL - filled.length - albums.length))];

  return (
    <AlbumRow title="For you" albums={cards}>
      {filled.map(({ id, name, songs }) => {
        const art = [...new Set(songs.map(({ image }) => image))];
        const tiles = art.length < 4 ? art.slice(0, 1) : art.slice(0, 4);
        return (
          <Link key={id} to="/playlists" className="hp-card" onClick={() => setCurrent(id)}>
            <span className={`hp-tiles ${tiles.length === 1 ? "is-single" : ""}`}>
              {tiles.map((image) => <img key={image} src={image} alt="" loading="lazy" decoding="async" />)}
            </span>
            <span className="hp-name"><span className="line">{name || "Untitled"}</span></span>
            <span className="hp-by">Playlist · {songs.length} {songs.length === 1 ? "song" : "songs"}</span>
          </Link>
        );
      })}
    </AlbumRow>
  );
}
