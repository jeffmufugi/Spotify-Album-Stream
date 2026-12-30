import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import Arrow from "./Arrow";
import ShareButton from "./ShareButton";
import TasteCard from "./TasteCard";

const MOST = 6;
const inWords = (number, word) => `${number} ${word}${number === 1 ? "" : "s"}`;

// The visitor's artists side by side, wider the more of their songs they saved, then what those songs say
// about them. The picture to share opens on its own, so it's seen before it's sent.
export default function YourTaste({ name, artists, songs, level, total, link }) {
  const dialog = useRef(null);
  const [isSharing, setSharing] = useState(false);
  const top = artists.filter(({ image }) => image).slice(0, MOST);
  const most = top[0]?.count || 1;
  const open = () => {
    setSharing(true);
    dialog.current.showModal();
  };

  return (
    <section className="hp-section yo-taste">
      <div className="hp-heading">
        <h2 className="tour-title">Your taste</h2>
        <div className="ap-links">
          <button type="button" className="is-main" onClick={open}><span>share your card</span><Arrow /></button>
          {link && <ShareButton label="match with a friend" title={`${name || "My"} taste in music`} url={link} />}
        </div>
      </div>
      <ul className="yo-strip">
        {top.map((artist, index) => (
          <li key={artist.name} style={{ "--wide": 1 + (1.4 * artist.count) / most }}>
            <img src={artist.image} alt="" loading="lazy" decoding="async" />
            <span className="yo-place">{String(index + 1).padStart(2, "0")}</span>
            <span className="yo-who">
              {artist.id ? <Link to={`/artistinfo?id=${artist.id}`} className="ap-open">{artist.name}</Link> : artist.name}
              <small>{artist.count > 0 ? inWords(artist.count, "song") : "following"}</small>
            </span>
          </li>
        ))}
      </ul>
      {level && (
        <div className="yo-facts">
          <p>
            <strong>{level.name}</strong>
            Your typical song has <span className="ap-streams">{level.middle.toLocaleString("en-US")}</span> streams
          </p>
          <p>
            <strong>{total.toLocaleString("en-US")}</strong>
            streams on the {inWords(songs.filter(({ streams }) => streams).length, "song")} you saved
          </p>
        </div>
      )}
      {link && <p className="yo-tip">A match link shows your friend your name and up to 24 of your songs, then how well you two match.</p>}

      <dialog
        ref={dialog}
        className="yo-sheet"
        aria-label="Your card"
        onClose={() => setSharing(false)}
        onClick={(event) => event.target === event.currentTarget && dialog.current.close()}
      >
        {isSharing && (
          <TasteCard name={name} artists={artists.slice(0, 5).map(({ name, image }) => ({ name, image }))} level={level} total={total} songs={songs.length}>
            <button type="button" onClick={() => dialog.current.close()}><span>close</span></button>
          </TasteCard>
        )}
      </dialog>
    </section>
  );
}
