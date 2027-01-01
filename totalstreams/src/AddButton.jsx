import { addSong, hasSong, removeSong, usePlaylists } from "./playlistStore";

// Adds a song to the current playlist, or takes it out again. Shows words next to the mark with `label`, and says where it
// goes with `label="library"`, the page that lists everything they added.
// `onAdd` hears about it.
export default function AddButton({ song, label, className, onAdd }) {
  const { playlists } = usePlaylists();
  const savedIn = playlists.find((playlist) => hasSong(playlist, song.id));
  const { id, name, artist, artistId, albumId, album, image, streams, apple, preview } = song;
  return (
    <button
      type="button"
      className={className}
      aria-pressed={!!savedIn}
      aria-label={`${savedIn ? "Remove" : "Add"} ${name} ${savedIn ? "from" : "to"} your playlist`}
      onClick={() => {
        if (savedIn) return removeSong(savedIn.id, id);
        addSong({ id, name, artist, artistId, albumId, album, image, streams, apple, preview });
        onAdd?.(song);
      }}
    >
      <svg className="hp-mark" viewBox="0 0 16 16" aria-hidden="true">
        <path d={savedIn ? "M3 8.5l3.2 3.2L13 5" : "M8 3v10M3 8h10"} />
      </svg>
      {label && <span>{label === "library" ? (savedIn ? "in your library" : "add to library") : savedIn ? "added" : "add"}</span>}
    </button>
  );
}
