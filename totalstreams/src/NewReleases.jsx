import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { bigCover } from "./api";
import { songKey } from "./appleMusic";
import Arrow from "./Arrow";
import ArtistLinks from "./ArtistLinks";
import { mix, newReleases, trending, trendingSongs } from "./charts.json";
import { countSection } from "./count";
import { findNewSongs } from "./feed";
import PlayMark from "./PlayMark";
import { sayCount } from "./ratingWords";
import { hasReviews } from "./reviewStore";
import { useReviews } from "./Reviews";
import { shortName } from "./songNames";
import { toSong } from "./songPool";
import Stars from "./Stars";
import { showDay } from "./tour";
import useNear from "./useNear";
import "./Play.css";
import "./NewReleases.css";

const SIZE = 8;
// Without the ones at the top of the page.
const titleOf = ({ name, artist }) => `${songKey(name)} ${artist}`; // Some albums are out more than once
const onTop = new Set(trending.map(titleOf));
const shown = newReleases.filter((album) => !onTop.has(titleOf(album))).slice(0, SIZE);
const known = new Map([...mix, ...trendingSongs].filter(({ apple }) => apple?.preview).map((song) => [song.albumId, toSong(song)]));
const unknown = shown.filter(({ albumId }) => !known.has(albumId));

// What everyone gave the album, which leads to where the visitor can rate it.
const Rating = ({ album, isNear }) => {
  const { data } = useReviews(isNear ? album : null);
  const { count = 0, average, mine } = data?.pages[0] ?? {};
  const stars = mine?.stars ?? (count > 0 ? Math.round(average) : null);
  return (
    <Link to={`/album?id=${album.albumId}`} state={album} className="nr-rate" aria-label={`Rate ${album.name}`}>
      {stars && <Stars stars={stars} />}
      <span className="line">{mine ? "your rating" : count > 0 ? sayCount(count) : "rate it first"}</span> <Arrow />
    </Link>
  );
};

const WAIT = 160; // How long it stays on one before that plays, so a quick sweep doesn't stutter

// The latest albums that aren't already at the top of Discover, side by side like the stations on a radio. The one the mouse
// or finger is on opens up, and once the music is on, it changes along.
export default function NewReleases({ preview }) {
  const [near, isNear] = useNear("new-releases");
  const { data: found = {} } = useQuery({
    queryKey: ["newReleaseSongs", unknown.map(({ albumId }) => albumId).join()],
    queryFn: () => findNewSongs(unknown),
    enabled: isNear && unknown.length > 0,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  const songOf = ({ albumId }) => known.get(albumId) ?? found[albumId];
  const songs = shown.map(songOf);
  const player = preview.from(songs.filter(Boolean));
  const [at, setAt] = useState(0);
  const waiting = useRef(null);
  const latest = useRef(null);
  const album = shown[at];
  const song = songs[at];
  const playingAt = preview.url ? songs.findIndex((other) => other?.preview === preview.url) : -1;
  const isOn = playingAt >= 0;
  useEffect(() => {
    latest.current = { player, songs, url: preview.url, isOn };
  });
  useEffect(() => () => clearTimeout(waiting.current), []);
  // The player moves on by itself, or from its own buttons.
  useEffect(() => {
    if (playingAt >= 0) setAt(playingAt);
  }, [playingAt]);

  const open = (index) => {
    if (index === at) return;
    countSection("used", "new"); // A sweep isn't a click
    setAt(index);
    clearTimeout(waiting.current);
    waiting.current = setTimeout(() => {
      const now = latest.current;
      const wanted = now.songs[index]?.preview;
      if (now.isOn && wanted && wanted !== now.url) now.player.toggle(wanted);
    }, WAIT);
  };
  // By how far along the strip it is, so the one that's open is always under the pointer.
  const sweep = (event) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    open(Math.max(0, Math.min(shown.length - 1, Math.floor(((event.clientX - left) / width) * shown.length))));
  };
  const tap = (index) => {
    clearTimeout(waiting.current);
    setAt(index);
    if (songs[index]) player.toggle(songs[index].preview);
  };
  if (!album) return null;
  // On the open cover, or below it on a phone, where that's too narrow
  const info = (
    <>
      <div>
        <p>{showDay(new Date(album.date).toISOString().slice(0, 10))}{song && ` · ${song.name}`}</p>
        <p className="pl-name"><Link to={`/album?id=${album.albumId}`} state={album}><span className="line">{shortName(album.name)}</span></Link></p>
        <p className="pl-by"><ArtistLinks name={album.artist} id={album.artistId} /></p>
      </div>
      {hasReviews && <Rating key={album.albumId} album={album} isNear={isNear} />}
    </>
  );

  return (
    <section className="hp-section nr pl" ref={near}>
      <div className="pl-top">
        <div>
          <p className="ap-kind">Just came out</p>
          <h2 className="tour-title" data-nav="New">Sweep for the next one</h2>
        </div>
        <p className="pl-line">{isOn ? "Keep sweeping, the music follows." : "Tap a cover to start the music, then sweep across."}</p>
      </div>
      <div className="nr-dial" role="group" aria-label="New releases" onPointerMove={sweep} onPointerDown={sweep}>
        {shown.map((other, index) => (
          <div key={other.albumId} className={`nr-one ${index === at ? "is-open" : ""}`}>
            <button
              type="button"
              aria-label={`${other.name} by ${other.artist}${songs[index] ? (playingAt === index ? ", pause" : ", play") : ""}`}
              onFocus={({ target }) => target.matches(":focus-visible") && open(index)}
              onClick={() => tap(index)}
            >
              <img src={bigCover(other.image)} alt="" loading="lazy" decoding="async" draggable="false" />
              {index === at && songs[index] && <span className="pl-big" aria-hidden="true"><PlayMark isPlaying={playingAt === index} /></span>}
              {index !== at && <span className="nr-side" aria-hidden="true">{other.artist}</span>}
            </button>
            {index === at && <div className="nr-info is-over">{info}</div>}
          </div>
        ))}
      </div>
      <div className="hp-mix-progress" style={{ transform: `scaleX(${playingAt === at ? preview.progress : 0})` }} />
      <div className="nr-info is-under">{info}</div>
    </section>
  );
}
