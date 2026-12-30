import { keyFor, toggleSaved, useSavedItems } from "./savedItems";
import "./SaveButton.css";

// Keeps a video, story, podcast or album for later, on the visitor's own page, or takes it off again.
// `look`: "glass" on a picture, "pill" with an outline, "text" for words alone, or plain.
export default function SaveButton({ kind, item, look = "plain" }) {
  const key = keyFor(kind, item);
  const isSaved = useSavedItems().some((saved) => saved.key === key);
  return (
    <button
      type="button"
      className={`sb is-${look}`}
      aria-pressed={isSaved}
      aria-label={`${isSaved ? "Remove" : "Save"} ${item.title ?? item.name}`}
      onClick={() => toggleSaved(kind, item)}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" style={{ fill: isSaved ? "currentcolor" : "none" }}>
        <path d="M3.5 2h9v12L8 10.4 3.5 14z" />
      </svg>
      {["pill", "text"].includes(look) && <span>{isSaved ? "saved" : "save"}</span>}
    </button>
  );
}
