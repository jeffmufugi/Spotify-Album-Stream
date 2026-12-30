import { useState } from "react";
import { Link } from "react-router-dom";
import Reader, { PlayIcon, PopUpLink } from "./Reader";
import SaveButton from "./SaveButton";
import { useSavedItems } from "./savedItems";
import "./News.css";

const KINDS = { video: "videos", story: "stories", album: "albums", podcast: "podcasts" };
const NAMES = { video: "Video", story: "Story", podcast: "Podcast" };

const Card = ({ item, onOpen }) => {
  const { kind, title, name } = item;
  const [failed, setFailed] = useState(false);
  const picture = item.image ?? item.photo;
  const words = <span className="line">{title ?? name}</span>;
  return (
    <div className={`hp-card is-${kind}`}>
      <span className="sv-pic">
        {picture && !failed && (
          <img src={picture.replace("1600x900", "800x450")} alt="" loading="lazy" decoding="async" referrerPolicy={kind === "story" ? "no-referrer" : undefined} onError={() => setFailed(true)} />
        )}
        {["video", "podcast"].includes(kind) && <PlayIcon />}
      </span>
      {kind === "album" ? (
        <Link to={`/album?id=${item.albumId}`} state={item} className="hp-name ap-open">{words}</Link>
      ) : (
        <PopUpLink url={item.url} onOpen={() => onOpen(item)} className="hp-name ap-open">{words}</PopUpLink>
      )}
      <span className="hp-by">
        {kind === "album" ? [item.artist, item.year].filter(Boolean).join(" · ") : [NAMES[kind], item.show ?? item.site].filter(Boolean).join(" · ")}
      </span>
      <SaveButton kind={kind} item={item} look="glass" />
    </div>
  );
};

// What the visitor kept for later, the last one first. It opens here, in the same pop-ups.
export default function Saved() {
  const items = useSavedItems();
  const [picked, setPicked] = useState("all");
  const [open, setOpen] = useState(null); // What the pop-up opened on: { kind, items, first }
  const kinds = Object.keys(KINDS).filter((kind) => items.some((item) => item.kind === kind));
  const current = kinds.includes(picked) ? picked : "all"; // The last one of its kind may be gone
  const shown = current === "all" ? items : items.filter(({ kind }) => kind === current);
  const read = (first) => setOpen({ kind: KINDS[first.kind], items: items.filter(({ kind }) => kind === first.kind), first });

  return (
    <section className="hp-section">
      <div className="hp-heading">
        <h2 className="tour-title">Saved</h2>
        {items.length > 0 && <p className="yo-hint">Kept on this device</p>}
      </div>
      {items.length === 0 && <p className="yo-empty">Tap the bookmark on a video, story, podcast or album, and it waits for you here.</p>}
      {kinds.length > 1 && (
        <div className="hp-genres" role="group" aria-label="Saved">
          {["all", ...kinds].map((kind) => (
            <button key={kind} type="button" aria-pressed={kind === current} onClick={() => setPicked(kind)}>
              {KINDS[kind] ?? "all"} <span>{kind === "all" ? items.length : items.filter((item) => item.kind === kind).length}</span>
            </button>
          ))}
        </div>
      )}
      {items.length > 0 && (
        <div key={current} className="hp-row sv-row">
          {shown.map((item) => <Card key={item.key} item={item} onOpen={read} />)}
        </div>
      )}
      {open && <Reader {...open} onClose={() => setOpen(null)} />}
    </section>
  );
}
