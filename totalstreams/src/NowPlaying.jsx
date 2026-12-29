import AddButton from "./AddButton";
import ArtistLinks from "./ArtistLinks";
import PlayMark from "./PlayMark";

// Sits on top of the menu while a song plays, wherever the visitor has scrolled to.
export default function NowPlaying({ song, preview, onNext }) {
  return (
    <div className="hp-now" role="region" aria-label="Now playing">
      <div className="hp-now-line" style={{ transform: `scaleX(${preview.progress})` }} />
      <img src={song.image} alt="" width="40" height="40" />
      <p>
        <span className="hp-now-name">{song.name}</span>
        <ArtistLinks name={song.artist} id={song.artistId} />
      </p>
      <AddButton song={song} className="hp-icon" />
      <button type="button" className="hp-icon" aria-label="Stop" onClick={() => preview.toggle(song.preview)}>
        <PlayMark isPlaying />
      </button>
      <button type="button" className="hp-icon" aria-label="Next in your mix" onClick={onNext}>→</button>
    </div>
  );
}
