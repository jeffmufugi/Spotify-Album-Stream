import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchArtist } from "./artist";
import { shapeOf, toRows } from "./stillRows";
import useNear from "./useNear";
import "./Stills.css";

const MOST = 6; // And the wide one
const load = (url) =>
  new Promise((resolve) => {
    const picture = new Image();
    picture.onload = () => resolve({ url, width: picture.naturalWidth, height: picture.naturalHeight });
    picture.onerror = () => resolve(null);
    picture.src = url;
  });

// One photo at a time on black, with the arrow keys or a click on either side. A click on the photo closes it.
const Viewer = ({ photos, first, artist, onClose }) => {
  const dialog = useRef(null);
  const row = useRef(null);
  const [at, setAt] = useState(first);
  useEffect(() => {
    dialog.current.showModal();
    row.current.scrollLeft = first * row.current.clientWidth;
  }, [first]);
  const go = (by) => row.current.scrollBy({ left: by * row.current.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  return (
    <dialog
      ref={dialog}
      className="stl-view"
      aria-label={`Photos of ${artist}`}
      onClose={onClose}
      onKeyDown={(event) => {
        const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!by) return;
        event.preventDefault();
        go(by);
      }}
    >
      <div ref={row} className="stl-row" onScroll={({ currentTarget }) => setAt(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth))}>
        {photos.map(({ url }, index) => <div key={url} onClick={() => dialog.current.close()}><img src={url} alt={`${artist}, photo ${index + 1}`} /></div>)}
      </div>
      <button type="button" className="stl-close" aria-label="Close" onClick={() => dialog.current.close()}>✕</button>
      {photos.length > 1 && (
        <div className="stl-steps">
          <button type="button" aria-label="Photo before" disabled={at === 0} onClick={() => go(-1)}>←</button>
          <span>{at + 1} of {photos.length}</span>
          <button type="button" aria-label="Next photo" disabled={at === photos.length - 1} onClick={() => go(1)}>→</button>
        </div>
      )}
    </dialog>
  );
};

// An artist's photos at the end of their page and of their albums, laid out like a spread in a magazine, each in its own
// shape. They're from the artist's Spotify page, which doesn't say what they were taken for.
export default function Stills({ artist }) {
  const [near, isNear] = useNear(`stills ${artist.id}`);
  const [open, setOpen] = useState(null);
  const { data } = useQuery({ queryKey: ["artistOverview", artist.id], queryFn: fetchArtist, enabled: isNear && Boolean(artist.id) });
  const links = data ? [...new Set([data.banner, ...data.photos.slice(0, MOST)].filter(Boolean))] : [];
  const { data: photos = [] } = useQuery({ queryKey: ["stills", links.join()], queryFn: async () => (await Promise.all(links.map(load))).filter(Boolean), enabled: links.length > 0, staleTime: Infinity });
  if (photos.length === 0) return <div ref={near} />;
  return (
    <section className="hp-section stl">
      <div className="hp-heading"><h2 data-nav="Stills">In stills</h2></div>
      <div className={photos.length === 2 ? "stl-two" : undefined}>
      {toRows(photos).map((row) => (
        <div key={row[0].url} className="stl-line" style={{ "--shape": row.reduce((sum, photo) => sum + shapeOf(photo), 0) }}>
          {row.map((photo) => (
            <button key={photo.url} type="button" style={{ flexGrow: shapeOf(photo) * 10 }} aria-label={`Photo ${photos.indexOf(photo) + 1} of ${photos.length}: open it`} onClick={() => setOpen(photos.indexOf(photo))}>
              <img src={photo.url} alt="" />
            </button>
          ))}
        </div>
      ))}
      </div>
      <p className="stl-note">Photos from {artist.name}&apos;s Spotify page.</p>
      {open !== null && <Viewer photos={photos} first={open} artist={artist.name} onClose={() => setOpen(null)} />}
    </section>
  );
}
