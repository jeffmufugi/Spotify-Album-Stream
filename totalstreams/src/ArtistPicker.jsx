import { useEffect, useState } from "react";
import useSearch from "./useSearch";
import { knownArtists, sameSize, toggleFollow, useFollowed } from "./yourArtists";

const SIZE = 24;
const simple = (text) => text.normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

// Faces to tap, to follow or unfollow. `first` are the artists to begin with. Typing looks through the
// ones the site knows, and only searches Spotify when asked to, as that uses a RapidAPI request.
// With `isFinding`, the ones already followed only come up when typed. With `picked` and `onToggle`, it picks
// artists for something else and follows nobody.
export default function ArtistPicker({ first = [], isFinding = false, picked, onToggle = toggleFollow }) {
  const mine = useFollowed();
  const followed = picked ?? mine;
  const [start] = useState(() => [...new Map([...followed, ...first.filter(({ id, image }) => id && image), ...knownArtists].map((artist) => [artist.id, artist])).values()]);
  const [before] = useState(() => new Set(isFinding ? followed.map(({ id }) => id) : []));
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const { found, error } = useSearch(asked);

  // More the site has photos of, for typing. They're only downloaded once someone starts.
  const [others, setOthers] = useState([]);
  const isTyping = text !== "";
  useEffect(() => {
    if (!isTyping) return;
    import("./similar.json").then(
      ({ default: { artists } }) => setOthers(Object.entries(artists).map(([id, [name, photo]]) => ({ id, name, image: `https://i.scdn.co/image/${photo}` }))),
      () => {}
    );
  }, [isTyping]);

  const wanted = simple(text);
  const isAsked = asked !== "" && asked === text.trim();
  // Those found by searching stay in view after picking them.
  const all = [...new Map([...followed, ...start].map((artist) => [artist.id, artist])).values()];
  const isMatch = ({ name }) => simple(name).includes(wanted);
  const matches = wanted ? [...new Map([...all, ...others].filter(isMatch).map((artist) => [artist.id, artist])).values()].sort((a, b) => simple(b.name).startsWith(wanted) - simple(a.name).startsWith(wanted)) : [...all.filter(({ id }) => !start.some((artist) => artist.id === id)), ...start].filter(({ id }) => !before.has(id));
  const more = isAsked ? (found?.artists ?? []).filter(({ id, image }) => image && !matches.some((artist) => artist.id === id)) : [];
  const shown = [...matches, ...more].slice(0, Math.max(SIZE, wanted ? 0 : followed.length - before.size));

  return (
    <div className="yo-picker">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim().length > 1) setAsked(text.trim());
        }}
      >
        <input type="search" aria-label="Find an artist" placeholder="Find an artist" maxLength={60} value={text} onChange={(event) => setText(event.target.value)} />
        {text.trim().length > 1 && !isAsked && <button type="submit"><span className="line">search all artists</span></button>}
        {isAsked && !found && <span role="status">{error || "Searching…"}</span>}
        {isAsked && found && shown.length === 0 && <span role="status">No artists found.</span>}
      </form>
      <ul>
        {shown.map((artist) => (
          <li key={artist.id}>
            <button type="button" aria-pressed={followed.some(({ id }) => id === artist.id)} onClick={() => onToggle(artist)}>
              <img src={sameSize(artist.image)} alt="" width="320" height="320" loading="lazy" decoding="async" />
              <span>{artist.name}</span>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5" /></svg>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
