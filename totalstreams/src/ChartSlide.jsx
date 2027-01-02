import { useEffect, useState } from "react";
import AddButton from "./AddButton";
import AlbumLink from "./AlbumLink";
import { bigCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import ChartMove from "./ChartMove";
import PlayMark from "./PlayMark";
import RateLine, { RateSong } from "./RateLine";
import Ruler from "./Ruler";
import SaveButton from "./SaveButton";
import useFlick from "./useFlick";
import useFollow from "./useFollow";
import useRested from "./useRested";
import "./ChartSlide.css";

// One chart, one place at a time: the cover, the slider, and what it is with its number and its stars. `entries` are
// { id, image, name, artist, artistId, artists, number, note, move, song, album, page }, where `song` can play, `album` can be saved and rated,
// and `page` leads to the album (see AlbumLink.jsx). `onOpen` opens one instead, for videos, which are `isWide`.
export default function ChartSlide({ entries, label, name, preview, isWide, onOpen }) {
  const [current, setCurrent] = useState(entries[0]?.id);
  const at = Math.max(0, entries.findIndex(({ id }) => id === current));
  const entry = entries[at];
  const songs = entries.map(({ song }) => song).filter((song) => song?.preview);
  const song = entry?.song?.preview ? entry.song : null;
  const flick = useFlick(entries, entry, ({ id }) => setCurrent(id));
  const rested = useRested(current);
  useFollow({ song, songs, preview, onNext: (next) => setCurrent(entries.find((one) => one.song?.preview === next.preview).id) });
  const pictures = entries.map(({ image }) => image).join(" ");
  useEffect(() => {
    const preload = setTimeout(() => pictures.split(" ").forEach((image) => (new Image().src = image)), 600); // So a quick slide shows every one
    return () => clearTimeout(preload);
  }, [pictures]);
  if (!entry) return null;

  const isPlaying = !!song && preview.url === song.preview;
  const play = onOpen ? () => onOpen(entry) : song ? () => preview.from(songs).toggle(song.preview) : null;
  const picture = <img src={rested === entry.id ? bigCover(entry.image) : entry.image} style={{ backgroundImage: `url("${entry.image}")` }} alt="" />;
  return (
    <div className={`rz-pair cs ${isWide ? "is-wide" : ""}`}>
      <div className="cs-picture" {...flick}>
        {play ? (
          <button type="button" aria-label={`${isPlaying ? "Pause" : "Play"} ${entry.name} by ${entry.artist}`} onClick={play}>
            {picture}
            <span className="cs-play"><PlayMark isPlaying={isPlaying} /></span>
          </button>
        ) : (
          <AlbumLink {...entry.page} aria-label={`${entry.name}: see the album`}>{() => picture}</AlbumLink>
        )}
      </div>
      <Ruler count={entries.length} index={at} onPick={(index) => setCurrent(entries[index].id)} name={name} label={label} loops />
      <div className="cs-words">
        <p className="cs-name">
          {entry.page ? <AlbumLink {...entry.page} className="line">{(message) => message ?? entry.name}</AlbumLink> : entry.name}
          <ChartMove move={entry.move} />
        </p>
        <p className="cs-by"><ArtistLinks artists={entry.artists?.slice(0, 3)} name={entry.artist} id={entry.artistId} /></p>
        <p className="cs-number">{entry.number}</p>
        <p className="cs-note">{entry.note}</p>
        {entry.album ? <RateLine key={entry.id} album={entry.album} /> : entry.song ? <RateSong key={entry.id} song={entry.song} hasStars /> : null}
        <div className="ap-links">
          {play && (
            <button type="button" className="is-main" onClick={play}><PlayMark isPlaying={isPlaying} /> <span>{isPlaying ? "pause" : onOpen ? "watch" : "play"}</span></button>
          )}
          {entry.album ? <SaveButton key={entry.id} kind="album" item={entry.album} look="pill" /> : entry.song ? <AddButton key={entry.id} song={entry.song} label="library" /> : null}
        </div>
      </div>
    </div>
  );
}
