import { toggleShow, useSavedShows } from "./savedShows";

// Saves a concert to the visitor's own page, or takes it off again.
export default function SaveShow({ show }) {
  const isSaved = useSavedShows().some(({ id }) => id === show.id);
  return (
    <button
      type="button"
      className="hp-icon"
      aria-pressed={isSaved}
      aria-label={`${isSaved ? "Remove" : "Save"} ${show.artist} in ${show.city}`}
      onClick={() => toggleShow(show)}
    >
      <svg className="hp-mark" viewBox="0 0 16 16" aria-hidden="true">
        <path d={isSaved ? "M3 8.5l3.2 3.2L13 5" : "M8 3v10M3 8h10"} />
      </svg>
    </button>
  );
}
