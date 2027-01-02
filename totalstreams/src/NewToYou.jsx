import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AddButton from "./AddButton";
import { getJson } from "./api";
import ArtistLinks from "./ArtistLinks";
import browserStore from "./browserStore";
import { alsoOf, lineUp, nextFrom, randomFrom } from "./meetArtists.js";
import PlayMark from "./PlayMark";
import { usePlaylists } from "./playlistStore";
import { RateSong } from "./RateLine";
import { introduce } from "./recentPlays";
import { toSong } from "./songPool";
import { savedSongs } from "./taste";
import useNear from "./useNear";
import { savedArtists, useFollowed } from "./yourArtists";
import "./NewToYou.css";

const FACES = 14;
const MOST_MET = 400;
const newSeed = () => Math.floor(Math.random() * 1e9);
const metStore = browserStore("newToYouMet", [], Array.isArray); // Never leaves this browser

const fetchNew = async () => {
  const data = await getJson("/newtoyou.json");
  introduce(Object.values(data.artists).map(({ song }) => toSong(song)));
  return data;
};

// Smaller artists, one at a time, by way of a big one the visitor already likes: who they are, why them, and a song. Keeping the
// song asks for a rating, and steers who comes next. Anyone they've met doesn't come back.
export default function NewToYou({ preview }) {
  const [near, isNear] = useNear("new");
  const { data } = useQuery({ queryKey: ["newToYou"], queryFn: fetchNew, enabled: isNear, staleTime: Infinity });
  const followed = useFollowed();
  const { playlists } = usePlaylists();
  const [spot, setSpot] = useState(null);
  const [seed, setSeed] = useState(newSeed); // Another mix on each visit
  const [shown, setShown] = useState([]); // The IDs in the strip before the last shuffle
  const [held, setHeld] = useState(null); // Their artists when they started, so a save doesn't move the strip under their finger
  const saved = useMemo(() => savedSongs(playlists), [playlists]);
  const mine = useMemo(() => [...new Set([...followed.map(({ id }) => id), ...savedArtists(saved).map(({ id }) => id)])].filter(Boolean), [followed, saved]);
  const by = held ?? mine;
  const guides = useMemo(() => data && lineUp(data.guides, by, randomFrom(seed), shown), [data, by, seed, shown]);
  const about = (met) => ({ loved: new Set(mine), kept: new Set(saved.map(({ artistId }) => artistId)), met: new Set(met) });
  const now = spot ?? (guides && nextFrom(guides[0].id, guides, about(metStore.get())));

  const title = <h2 className="tour-title" data-nav="New to you">New to you</h2>;
  if (!data) return <section ref={near} className="hp-section ny is-empty" aria-busy="true">{title}</section>;
  if (!now) {
    return (
      <section ref={near} className="hp-section ny">
        {title}
        <p className="ny-why">You&apos;ve met everyone here. <button type="button" className="line" onClick={() => metStore.set([])}>Start over</button></p>
      </section>
    );
  }

  const { guide, id } = now;
  const artist = data.artists[id];
  const song = toSong(artist.song);
  const also = alsoOf(id, guide, guides);
  const star = guide.past?.[id];
  const isPlaying = preview.url === song.preview;
  const isKept = saved.some((one) => one.id === song.id);
  const go = (next) => {
    setHeld((before) => before ?? mine);
    if (!next) return setSpot(null);
    setSpot(next);
    if (isPlaying && next.id !== id) preview.from([toSong(data.artists[next.id].song)]).toggle(data.artists[next.id].song.apple.preview);
  };
  const move = () => {
    const met = [...metStore.get().filter((one) => one !== id), id].slice(-MOST_MET);
    metStore.set(met);
    go(nextFrom(guide.id, guides, about(met)));
  };
  const start = (other) => other.id !== guide.id && go(nextFrom(other.id, guides, about(metStore.get())));
  const faces = guides.slice(0, FACES);
  const shuffle = () => {
    const next = newSeed();
    const before = faces.map((face) => face.id);
    setSeed(next);
    setShown(before);
    setHeld(mine);
    const line = lineUp(data.guides, mine, randomFrom(next), before).filter((other) => other.id !== guide.id);
    go(nextFrom(line[0].id, line, about(metStore.get())));
  };
  return (
    <section ref={near} className="hp-section ny">
      <div className="ny-top">
        {title}
        <p className="ny-small">Pick someone you like. Meet someone smaller.</p>
        <button type="button" className="ny-shuffle" onClick={shuffle}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4.5h2.6c3.6 0 4.2 7 7.8 7h2.4M1.5 11.5h2.6c1.4 0 2.3-1 3-2.3M8.9 6.800c.7-1.300 1.600-2.300 3-2.300h2.400M12.400 2.400l2.100 2.100-2.100 2.100M12.400 9.400l2.100 2.100-2.100 2.100" /></svg>
          <span>shuffle</span>
        </button>
      </div>
      <div key={seed} className="ny-strip" role="group" aria-label="Artists you like">
        {(faces.includes(guide) ? faces : [guide, ...faces.slice(1)]).map((face, index) => (
          <button key={face.id} type="button" style={{ "--wait": `${index * 30}ms` }} aria-pressed={face.id === guide.id} onClick={(event) => {
            start(face);
            event.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
          }}>
            <img src={face.image.replace(/ab6761610000[0-9a-f]{4}/, "ab67616100005174")} alt="" loading="lazy" decoding="async" />
            <span>{face.name}</span>
          </button>
        ))}
      </div>
      <div key={id} className="ny-body">
        <button type="button" className="ny-photo" aria-label={`${isPlaying ? "Pause" : "Play"} ${song.name} by ${artist.name}`} onClick={() => preview.from([song]).toggle(song.preview)}>
          <img src={artist.image} alt="" />
          <span className="ny-song">
            <span className="ny-play" aria-hidden="true"><PlayMark isPlaying={isPlaying} /></span>
            <span className="ny-track"><b>{song.name}</b><span>{new Date(`${artist.song.date}T00:00:00Z`).getUTCFullYear()}</span></span>
          </span>
        </button>
        <div className="ny-text">
          <p className="ny-say" aria-live="polite"><span>You like {guide.name}?</span> <strong>Hear <ArtistLinks name={artist.name} id={id} />.</strong></p>
          <p className="ny-why">
            {star ? <>Closer to {guide.name} than <b>{star}</b> is.</> : also ? <>Fans of <b>{also.name}</b> play them too.</> : <>Fans of {guide.name} play them too.</>}
          </p>
          <div className="ap-links ny-do">
            <AddButton song={song} label="library" className="is-main" onAdd={() => go(now)} />
            <button type="button" onClick={move}><span>{isKept ? "who's next" : "not for me"}</span> <span aria-hidden="true">→</span></button>
          </div>
          <RateSong key={`${song.id} ${isKept}`} song={song} isWanted={isKept} />
          <p className="ny-small ny-from">By Spotify&apos;s “Fans also like”.</p>
        </div>
      </div>
    </section>
  );
}
