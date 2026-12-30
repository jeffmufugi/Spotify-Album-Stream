import "./PlayRelease.css";

const AROUND = 2 * Math.PI * 22; // The ring's length

// The play button on a release's cover, with a ring that fills as the preview plays. `song` is the one it plays.
export default function PlayRelease({ song, preview }) {
  const isPlaying = preview.url === song.preview;
  return (
    <button
      type="button"
      className={`np-play pr ${isPlaying ? "is-playing" : ""} ${isPlaying && preview.isLoading ? "is-loading" : ""}`}
      aria-label={isPlaying ? `Stop ${song.name}` : `Play a preview of ${song.name}`}
      onClick={() => preview.toggle(song.preview)}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        {isPlaying && <circle cx="24" cy="24" r="22" strokeDasharray={AROUND} strokeDashoffset={AROUND * (1 - preview.progress)} />}
        <path d={isPlaying ? "M18 16h4v16h-4zM26 16h4v16h-4z" : "M19 15.5v17l14-8.5z"} />
      </svg>
    </button>
  );
}
