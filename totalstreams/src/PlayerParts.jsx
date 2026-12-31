import { mute, pause, playFromQueue, repeat, resume, seek, setVolume, shuffle } from "./player";
import PlayMark from "./PlayMark";

// What the player on the menu and the big one (see BigPlayer.jsx) have in common.
const ICONS = {
  back: "M12.5 3.5v9L6 8zM4 3.5v9",
  next: "M3.5 3.5v9L10 8zM12 3.5v9",
  shuffle: "M1.5 4.5h2.4c1 0 1.9.5 2.4 1.3l3 4.4c.5.8 1.4 1.3 2.4 1.3h2.5M1.5 11.5h2.4c1 0 1.9-.5 2.4-1.3M9.3 5.8c.5-.8 1.4-1.3 2.4-1.3h2.5M12.4 2.5l2 2-2 2M12.4 9.5l2 2-2 2",
  repeat: "M2.5 7V6a2.5 2.5 0 012.5-2.5h8M11 1.5l2 2-2 2M13.5 9v1a2.5 2.5 0 01-2.5 2.5H3M5 14.5l-2-2 2-2",
  loud: "M2 6v4h2.5L8 13V3L4.5 6zM10.5 5.8a3 3 0 010 4.4M12.4 3.8a6 6 0 010 8.4",
  quiet: "M2 6v4h2.5L8 13V3L4.5 6zM10.5 5.8a3 3 0 010 4.4",
  mute: "M2 6v4h2.5L8 13V3L4.5 6zM11 6l4 4M15 6l-4 4",
  list: "M2 4h12M2 8h12M2 12h7",
  close: "M4 4l8 8M12 4l-8 8",
  more: "M3.5 10L8 5.5l4.5 4.5",
  less: "M3.5 6L8 10.5 12.5 6",
};
export const Icon = ({ name, children }) => <svg className={`now-icon is-${name}`} viewBox="0 0 16 16" aria-hidden="true"><path d={ICONS[name]} />{children}</svg>;
export const showTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const REPEAT = { off: "Repeat is off", all: "Repeating all of them", one: "Repeating this song" };

// What's coming up. Picking one plays it.
export const UpNext = ({ songs, onClose }) => (
  <section className="now-queue" aria-label="Up next">
    <header>
      <h2>Up next</h2>
      <button type="button" aria-label="Close the list" onClick={onClose}><Icon name="close" /></button>
    </header>
    <ol>
      {songs.map((song) => (
        <li key={song.preview}>
          <button type="button" onClick={() => playFromQueue(song)}>
            <img src={song.image} alt="" width="40" height="40" loading="lazy" />
            <span><span>{song.name}</span><span>{song.artist}</span></span>
          </button>
        </li>
      ))}
    </ol>
  </section>
);

export const SeekBar = ({ progress, length }) => (
  <input
    type="range"
    className="now-seek"
    aria-label="Place in the song"
    aria-valuetext={`${showTime(progress * length)} of ${showTime(length)}`}
    min="0"
    max="1"
    step="0.005"
    value={progress}
    style={{ "--part": progress }}
    onChange={(event) => seek(Number(event.target.value))}
  />
);

export const PlayButton = ({ isPlaying, isLoading }) => (
  <button type="button" className={`now-play ${isLoading ? "is-loading" : ""}`} aria-label={isPlaying ? "Pause" : "Play"} onClick={isPlaying ? pause : resume}>
    <PlayMark isPlaying={isPlaying} />
  </button>
);

export const ShuffleButton = ({ isShuffled, disabled }) => (
  <button type="button" aria-label="Shuffle" title="Shuffle" aria-pressed={isShuffled} disabled={disabled} onClick={shuffle}><Icon name="shuffle" /></button>
);

export const RepeatButton = ({ repeats }) => (
  <button type="button" aria-label={REPEAT[repeats]} title={REPEAT[repeats]} aria-pressed={repeats !== "off"} onClick={repeat}>
    <Icon name="repeat">{repeats === "one" && <text x="8" y="10.2" textAnchor="middle">1</text>}</Icon>
  </button>
);

export const Volume = ({ volume, isMuted }) => {
  const isSilent = isMuted || volume === 0;
  return (
    <span className="now-volume">
      <button type="button" aria-label={isSilent ? "Sound on" : "Mute"} title={isSilent ? "Sound on" : "Mute"} onClick={mute}><Icon name={isSilent ? "mute" : volume < 0.5 ? "quiet" : "loud"} /></button>
      <input type="range" aria-label="Volume" min="0" max="1" step="0.02" value={isSilent ? 0 : volume} style={{ "--part": isSilent ? 0 : volume }} onChange={(event) => setVolume(Number(event.target.value))} />
    </span>
  );
};
