import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AddButton from "./AddButton";
import { getJson } from "./api";
import ArtistLinks from "./ArtistLinks";
import browserStore from "./browserStore";
import { alsoLiked, lineUp, nextFrom, pickFor, randomFrom } from "./meetArtists.js";
import PlayMark from "./PlayMark";
import { usePlaylists } from "./playlistStore";
import { RateSong } from "./RateLine";
import { introduce } from "./recentPlays";
import Ruler from "./Ruler";
import { toSong } from "./songPool";
import { savedSongs } from "./taste";
import useFollow from "./useFollow";
import useNear from "./useNear";
import { savedArtists, useFollowed } from "./yourArtists";
import "./NewToYou.css";

const FIRST = 14; // That make way for others after a shuffle
const MOST_MET = 400;
const newSeed = () => Math.floor(Math.random() * 1e9);
const metStore = browserStore("newToYouMet", [], Array.isArray); // Never leaves this browser

const fetchNew = async () => {
  const data = await getJson("/newtoyou.json");
  const songs = Object.values(data.artists).map(({ song }) => toSong(song));
  introduce(songs);
  return { ...data, songs };
};

// Smaller artists, one at a time, by way of a big one the visitor already likes, who the slider picks: who they are and a song. Keeping the
// song asks for a rating, and steers who comes next. Anyone they've met doesn't come back.
export default function NewToYou({ preview }) {
  const [near, isNear] = useNear("new");
  const { data } = useQuery({ queryKey: ["newToYou"], queryFn: fetchNew, enabled: isNear, staleTime: Infinity });
  const followed = useFollowed();
  const { playlists } = usePlaylists();
  const [spot, setSpot] = useState(null);
  const [seed, setSeed] = useState(newSeed); // Another mix on each visit
  const [shown, setShown] = useState([]); // The first IDs before the last shuffle
  const [held, setHeld] = useState(null); // Their artists when they started, so a save doesn't move the slider under their finger
  const saved = useMemo(() => savedSongs(playlists), [playlists]);
  const mine = useMemo(() => [...new Set([...followed.map(({ id }) => id), ...savedArtists(saved).map(({ id }) => id)])].filter(Boolean), [followed, saved]);
  const by = held ?? mine;
  const guides = useMemo(() => data && lineUp(data.guides, by, randomFrom(seed), shown), [data, by, seed, shown]);
  const about = (met) => ({ loved: new Set(mine), kept: new Set(saved.map(({ artistId }) => artistId)), met: new Set(met) });
  const now = spot ?? (guides && nextFrom(guides[0].id, guides, about(metStore.get())));
  const [isSlid, setSlid] = useState(false); // By the slider, which is a clean cut
  useFollow({ song: now && toSong(data.artists[now.id].song), songs: data?.songs ?? [], preview: { ...preview, from: () => preview } });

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
  const also = alsoLiked(id, guide, guides, new Set(mine));
  const isPlaying = preview.url === song.preview;
  const isKept = saved.some((one) => one.id === song.id);
  const go = (next) => {
    setHeld((before) => before ?? mine);
    setSlid(false);
    setSpot(next);
  };
  const move = () => {
    const met = [...metStore.get().filter((one) => one !== id), id].slice(-MOST_MET);
    metStore.set(met);
    go(nextFrom(guide.id, guides, about(met)));
  };
  // Those with someone left to meet
  const open = guides.filter((other) => other.id === guide.id || pickFor(other, guides, about(metStore.get())));
  const slide = (index) => {
    go(open[index].id === guide.id ? now : nextFrom(open[index].id, guides, about(metStore.get())));
    setSlid(true);
  };
  const shuffle = () => {
    const next = newSeed();
    const before = open.slice(0, FIRST).map((one) => one.id);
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
        <p className="ny-small">Slide to someone you like. Meet someone smaller.</p>
        <button type="button" className="ny-shuffle" onClick={shuffle}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4.5h2.6c3.6 0 4.2 7 7.8 7h2.4M1.5 11.5h2.6c1.4 0 2.3-1 3-2.3M8.9 6.800c.7-1.300 1.600-2.300 3-2.300h2.400M12.400 2.400l2.100 2.100-2.100 2.100M12.400 9.400l2.100 2.100-2.100 2.100" /></svg>
          <span>shuffle</span>
        </button>
      </div>
      <div className={`ny-body ${isSlid ? "is-slid" : ""}`}>
        <button key={id} type="button" className="ny-photo" aria-label={`${isPlaying ? "Pause" : "Play"} ${song.name} by ${artist.name}`} onClick={() => preview.from([song]).toggle(song.preview)}>
          <img src={artist.image} alt="" />
          <span className="ny-song">
            <span className="ny-play" aria-hidden="true"><PlayMark isPlaying={isPlaying} /></span>
            <span className="ny-track"><b>{song.name}</b><span>{new Date(`${artist.song.date}T00:00:00Z`).getUTCFullYear()}</span></span>
          </span>
        </button>
        <Ruler key={`${seed} ${open.length}`} count={open.length} index={open.findIndex((one) => one.id === guide.id)} onPick={slide} name="An artist you like" label={(index) => open[index]?.name ?? ""} loops />
        <div key={`${id} ${guide.id}`} className="ny-text">
          <p className="ny-say" aria-live="polite"><span>You like {guide.name}{also && ` and ${also.name}`}?</span> <strong>Hear <ArtistLinks name={artist.name} id={id} />.</strong></p>
          <div className="ap-links ny-do">
            <AddButton song={song} label="library" className="is-main" onAdd={() => go(now)} />
            <button type="button" onClick={move}><span>{isKept ? "who's next" : "not for me"}</span> <span aria-hidden="true">→</span></button>
          </div>
          <RateSong key={`${song.id} ${isKept}`} song={song} isWanted={isKept} hasStars />
          <p className="ny-small ny-from">By Spotify&apos;s “Fans also like”.</p>
        </div>
      </div>
    </section>
  );
}
