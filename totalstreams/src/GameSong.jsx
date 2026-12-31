import { largeCover } from "./api";
import FlipNumber from "./FlipNumber";
import PlayMark from "./PlayMark";

// One side of a matchup: its cover to pick, and its streams once they have.
export default function GameSong({ song, side, picked, wins, preview, onPick }) {
  const isPlaying = preview.url === song.preview;
  const isDone = picked !== null;
  return (
    <div className={`gm-song ${isDone ? (wins ? "is-winner" : "is-loser") : ""} ${picked === side ? "is-picked" : ""}`}>
      <button type="button" className="gm-pick" disabled={isDone} aria-label={`${song.name} by ${song.artist}`} onClick={() => onPick(side)}>
        <img src={largeCover(song.image)} alt="" />
      </button>
      <div className="gm-text">
        <p className="gm-number">{isDone && <FlipNumber value={song.streams} />}</p>
        <p className="gm-name">{song.name}</p>
        <p className="gm-artist">{song.artist}</p>
      </div>
      <button type="button" className="gm-play" aria-label={`${isPlaying ? "Pause" : "Play"} ${song.name}`} onClick={() => preview.toggle(song.preview)}>
        <PlayMark isPlaying={isPlaying} />
      </button>
    </div>
  );
}
