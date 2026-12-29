import { useState } from "react";
import { addSong, createPlaylist, hasSong, removeSong, usePlaylists } from "./playlistStore";
import "./SaveSong.css";

const Mark = ({ isOn }) => (
  <svg className="sv-mark" viewBox="0 0 16 16" aria-hidden="true">
    <path d={isOn ? "M3 8.5l3.2 3.2L13 5" : "M8 3v10M3 8h10"} />
  </svg>
);

// The listening bubble's bottom row. One tap adds the song to the current playlist, then the
// other playlists appear in case it belongs elsewhere.
export default function SaveSong({ song, onResize }) {
  const { playlists } = usePlaylists();
  const [isOpen, setOpen] = useState(false);
  const savedIn = playlists.filter((playlist) => hasSong(playlist, song.id));

  const open = () => {
    if (!savedIn.length) addSong(song);
    setOpen(true);
    requestAnimationFrame(onResize); // It just grew
  };
  const label =
    savedIn.length === 0 ? "Add to playlist" : savedIn.length === 1 ? `In ${savedIn[0].name}` : `In ${savedIn.length} playlists`;

  return (
    <div className="sv">
      <button type="button" onClick={open} aria-expanded={isOpen}>
        <Mark isOn={savedIn.length > 0} />
        <span aria-live="polite">{label}</span>
      </button>
      {isOpen && (
        <ul>
          {playlists.map((playlist) => {
            const isIn = hasSong(playlist, song.id);
            return (
              <li key={playlist.id}>
                <button
                  type="button"
                  aria-pressed={isIn}
                  onClick={() => (isIn ? removeSong(playlist.id, song.id) : addSong(song, playlist.id))}
                >
                  <span>{playlist.name}</span>
                  <Mark isOn={isIn} />
                </button>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => {
                createPlaylist([song]);
                requestAnimationFrame(onResize);
              }}
            >
              <span>New playlist</span>
              <Mark />
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
