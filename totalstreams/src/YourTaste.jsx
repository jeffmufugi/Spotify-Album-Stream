import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import Arrow from "./Arrow";
import CloseToYours from "./CloseToYours";
import ShareButton from "./ShareButton";
import ShuffleButton from "./ShuffleButton";
import TasteCard from "./TasteCard";
import useSuggested from "./useSuggested";

const inWords = (number, word) => `${number} ${word}${number === 1 ? "" : "s"}`;

// Artists close to the ones the visitor follows, then what the songs they saved say about them. The picture to share opens on its own, so it's seen before it's sent.
export default function YourTaste({ name, followed, artists, songs, level, total, link }) {
  const suggested = useSuggested(followed);
  const dialog = useRef(null);
  const [isSharing, setSharing] = useState(false);
  const open = () => {
    setSharing(true);
    dialog.current.showModal();
  };

  return (
    <section className="hp-section yo-taste">
      <div className="hp-heading">
        <h2 className="tour-title">Your taste</h2>
        <div className="ap-links">
          {suggested.canShuffle && <ShuffleButton onClick={suggested.shuffle} />}
          <button type="button" className="is-main" onClick={open}><span>share your card</span><Arrow /></button>
          <Link to="/vibe"><span>read someone&apos;s vibe</span><Arrow /></Link>
          {link && <ShareButton label="match with a friend" title={`${name || "My"} taste in music`} url={link} />}
        </div>
      </div>
      <CloseToYours suggested={suggested} />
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
