import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import AddButton from "./AddButton";
import Arrow from "./Arrow";
import { songKey } from "./appleMusic";
import { findSongs } from "./feed";
import PreviewButton from "./PreviewButton";
import { introduce } from "./recentPlays";
import { toggleShow, useSavedShows } from "./savedShows";
import { countdown, showDay, showTime } from "./tour";
import usePreview from "./usePreview";
import { otherDates } from "./otherDates";
import "./ReleasePanel.css";
import "./ShowPanel.css";

const SONGS = 4;
const DATES = 5;

// Ticket sites don't let other sites show them, so on a computer they get a small window of their own, with
// this page still behind it. Phones, and browsers that refuse it, open the link as usual.
const openTickets = (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !matchMedia("(hover: hover) and (min-width: 900px)").matches) return;
  const width = 1000;
  const height = Math.min(820, window.screen.availHeight - 80);
  const left = Math.round(window.screenX + (window.outerWidth - width) / 2);
  const top = Math.round(window.screenY + (window.outerHeight - height) / 2);
  const opened = window.open("", "_blank", `popup,width=${width},height=${height},left=${left},top=${top}`);
  if (!opened) return;
  event.preventDefault();
  opened.opener = null; // The ticket site gets no hold on this page
  opened.location.href = event.currentTarget.href;
};

const siteOf = (url) => new URL(url).hostname.replace(/^(www|open)\./, "");

// A concert in the pop-up (see Reader.jsx): who, where and when, a few songs to hear, and the way to tickets.
// `item` is a show from savedShows.js, with `dates` when the page knows more of the artist's.
export default function ShowPanel({ item, isNear, isResting, position, onClose }) {
  const [show, setShow] = useState(item); // Another date can be picked here
  const { artistId, artist } = item;
  const { data: songs } = useQuery({
    queryKey: ["showSongs", artistId],
    queryFn: async () => {
      const found = await findSongs([{ id: artistId, name: artist }], 25);
      return found.filter((song, index) => found.findIndex(({ name }) => songKey(name) === songKey(song.name)) === index).slice(0, SONGS);
    },
    enabled: isResting,
    staleTime: Infinity,
    retry: 1,
  });
  const preview = usePreview().from(songs ?? []);
  useEffect(() => introduce(songs ?? []), [songs]);
  const isSaved = useSavedShows().some(({ id }) => id === show.id);
  const others = otherDates(item).filter(({ id }) => id !== show.id).slice(0, DATES);
  const time = showTime(show.at);

  return (
    <div className="rs sp">
      <span className="rs-cover">{isNear && <img src={item.photo ?? item.image} alt="" />}</span>
      <div className="rs-side">
        <button type="button" className="rs-close" aria-label="Close" onClick={onClose}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </button>
        <p className="rs-kind">{countdown(show.at)}</p>
        <h2 className="rs-name" data-nav=""><Link to={`/artistinfo?id=${artistId}`} onClick={onClose}>{artist}</Link></h2>
        <p className="sp-when">{showDay(show.at)}{time && `, ${time}`}</p>
        <p className="sp-where">{show.venue}, {show.city}</p>
        <div className="rs-buttons">
          <a href={show.url} target="_blank" rel="noreferrer" onClick={openTickets}>get tickets <Arrow /></a>
          <button type="button" aria-pressed={isSaved} onClick={() => toggleShow({ id: show.id, at: show.at, city: show.city, venue: show.venue, url: show.url, artistId, artist, image: item.image })}>
            {isSaved ? "saved" : "save show"}
          </button>
        </div>
        {songs?.length > 0 && (
          <>
            <h3 className="sp-label">Hear them first</h3>
            <ol className="rs-songs">
              {songs.map((song, index) => (
                <li key={song.id} className={song.preview === preview.url ? "is-on" : undefined}>
                  <PreviewButton number={String(index + 1).padStart(2, "0")} name={song.name} url={song.preview} preview={preview} />
                  <button type="button" className="rs-song" tabIndex={-1} onClick={() => preview.toggle(song.preview)}>{song.name}</button>
                  <AddButton song={song} className="hp-icon" />
                </li>
              ))}
            </ol>
          </>
        )}
        {others.length > 0 && (
          <>
            <h3 className="sp-label">Other dates</h3>
            <ul className="sp-dates">
              {others.map((other) => (
                <li key={other.id}>
                  <button type="button" onClick={() => setShow({ ...item, ...other })}>
                    <span>{showDay(other.at)}</span> {other.city}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="rs-links">
          <span className="sp-site">tickets at {siteOf(show.url)}</span>
          {position}
        </div>
      </div>
    </div>
  );
}
