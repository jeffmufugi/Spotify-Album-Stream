import "./PreviewButton.css";

const AROUND = 2 * Math.PI * 10; // The ring's length

// A track's number, which turns into a play button, with a ring that fills as the preview plays.
export default function PreviewButton({ number, name, url, preview }) {
  const isPlaying = preview.url === url;
  return (
    <button
      type="button"
      className={`pb ${isPlaying ? "is-playing" : ""} ${isPlaying && preview.isLoading ? "is-loading" : ""}`}
      aria-label={isPlaying ? `Stop ${name}` : `Play a preview of ${name}`}
      onClick={() => preview.toggle(url)}
    >
      <span className="ap-number">{number}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle className="pb-track" cx="12" cy="12" r="10" />
        {isPlaying && (
          <circle
            className="pb-ring"
            cx="12"
            cy="12"
            r="10"
            strokeDasharray={AROUND}
            strokeDashoffset={AROUND * (1 - preview.progress)}
          />
        )}
        {isPlaying ? <path d="M9 8.5h2v7H9zM13 8.5h2v7h-2z" /> : <path d="M10 8.2v7.6l6-3.8z" />}
      </svg>
    </button>
  );
}
