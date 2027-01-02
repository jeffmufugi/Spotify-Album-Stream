import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import AddButton from "./AddButton";
import AlbumLink from "./AlbumLink";
import { fetchAlbum, heroCover } from "./api";
import Arrow from "./Arrow";
import { inWords, movesOf } from "./chartMoves";
import { albumLists, before, moreAlbums, trending, updated } from "./charts.json";
import { countSection } from "./count";
import { GLOBAL_LINES, US_LINES, albumLine, songLine, totalLine } from "./inScale";
import PastDay from "./PastDay";
import PlayMark from "./PlayMark";
import RateLine, { RateSong } from "./RateLine";
import Ruler from "./Ruler";
import SaveButton from "./SaveButton";
import { openAt, rememberSeen } from "./seenTop";
import { songByPreview, toSong } from "./songPool";
import useDaily from "./useDaily";
import useFlick from "./useFlick";
import useFollow from "./useFollow";
import useNextCover from "./useNextCover";
import usePlaces, { dayLabel } from "./usePlaces";
import useRested from "./useRested";
import "./DiscoverHero.css";

const updatedLabel = new Date(updated).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const moves = movesOf(trending.map(({ albumId }) => albumId), before?.albums);

// What the section can show, each as { id, image, name, artist, artistId, move, song, album }, from number one down.
// `song` is what plays, and `album` leads to its page (see AlbumLink.jsx).
// `raw` is the album as charts.json has it, and `isTop` has its songs counted on its own page too.
const found = [...trending, ...moreAlbums].map((album, index) => ({
  ...album,
  raw: album,
  isTop: index < trending.length,
  id: album.albumId,
  move: moves.get(album.albumId),
  song: songByPreview.get(album.song?.apple?.preview),
  album: { to: `/album?id=${album.albumId}`, state: album },
}));
const albumById = new Map(found.map((album) => [album.id, album]));
const ALBUMS = Object.fromEntries(Object.entries(albumLists).map(([name, ids]) => [name, ids.map((id) => albumById.get(id)).filter(Boolean)]));
const PLACES = {
  global: { name: "Global", where: "worldwide", albums: "Most streamed new albums worldwide", lines: GLOBAL_LINES },
  us: { name: "US", where: "in the US", albums: "Most played in the US, on Apple Music", lines: US_LINES },
  new: { name: "Just out", albums: "Most streamed of the past 45 days" }, // Only albums
};
const idsOf = (items) => items.map(({ id }) => id);
const SEEN_AFTER = 700; // Not the ones that only slid past
const toItem = (song) => ({
  ...song,
  song: song.apple?.preview ? toSong(song) : null,
  album: song.albumId ? { to: `/album?id=${song.albumId}` } : { find: { album: song.album, song: song.name, artist: song.artist, artistId: song.artistId } },
});

// How many letters the longest line has when a title is split evenly over one to four lines. The styles
// pick the split that lets the title be the biggest.
const linesOf = (title) => {
  const words = title.split(" ");
  const longest = (count, from = 0) => {
    if (count === 1) return words.slice(from).join(" ").length;
    let best = Infinity;
    for (let to = from + 1; to <= words.length - count + 1; to += 1) {
      best = Math.min(best, Math.max(words.slice(from, to).join(" ").length, longest(count - 1, to)));
    }
    return best;
  };
  return Object.fromEntries([1, 2, 3, 4].map((count) => [`--line-${count}`, longest(Math.min(count, words.length))]));
};

// The trending albums, or the day's top songs, from number one down, each with its whole cover. The slider goes through them.
export default function DiscoverHero({ preview }) {
  // The last album stays underneath while the next one slides over it. A flick is a clean cut instead.
  // `from` is where the small cover was that grows into it, and `isBack` comes in from the left.
  const [{ current, last, isFlicked, from, isBack }, setSlide] = useState(() => {
    const current = openAt(idsOf(ALBUMS.global));
    return { current, last: ALBUMS.global[current].image };
  });
  const [isSongs, setSongs] = useState(false);
  const [region, setRegion] = useState("global");
  const [isWanted, setWanted] = useState(false);
  const { data: places, isError } = usePlaces(isWanted);
  const place = PLACES[region];
  const chart = isSongs ? places?.[region] : null; // The albums stay until it's in
  const items = useMemo(() => chart?.songs.map(toItem) ?? ALBUMS[region], [chart, region]);
  const songs = items.map(({ song }) => song).filter(Boolean);
  const item = items[current] ?? items[0];
  const { song } = item;
  const move = chart || region === "global" ? item.move : null; // Albums' moves are on the worldwide list
  const show = (index) => setSlide({ current: index, last: item.image });
  const area = useRef(null);
  // A clean cut, from a finger or the slider
  const cut = (index) => index !== current && setSlide({ current: index, last: items[index].image, isFlicked: true });
  const flick = useFlick(items, item, (next) => cut(items.indexOf(next)));
  const rested = useRested(item.image);
  useFollow({ song, songs, preview, onNext: (next) => cut(items.findIndex((one) => one.song?.preview === next.preview)) });
  const choose = (wantsSongs, where = region) => {
    const place = wantsSongs && where === "new" ? "global" : where;
    setWanted(true);
    setSongs(wantsSongs);
    setRegion(place);
    const list = wantsSongs ? places?.[place]?.songs : ALBUMS[place];
    show(list ? openAt(idsOf(list)) : 0);
  };
  // The first time, the songs are only in later.
  const isIn = !!places;
  useEffect(() => {
    if (isIn && chart) setSlide(({ last }) => ({ current: openAt(idsOf(chart.songs)), last }));
  }, [isIn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const timer = setTimeout(rememberSeen, SEEN_AFTER, item.id);
    return () => clearTimeout(timer);
  }, [item.id]);
  const isPlaying = !!song && preview.url === song.preview;
  const at = (step) => (current + step + items.length) % items.length;
  const lead = useNextCover({
    area,
    index: current,
    next: items[at(1)],
    previous: items[at(-1)],
    step: (by, from) => {
      countSection("used", "top");
      setSlide({ current: at(by), last: item.image, isBack: by < 0, from: by > 0 && from.width > 0 ? from : null });
    },
  });

  // The small cover grows into the big one.
  const cover = useRef(null);
  useLayoutEffect(() => {
    if (!from || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { left, top, width, height } = cover.current.parentElement.getBoundingClientRect();
    const start = `translate(${from.left - left}px, ${from.top - top}px) scale(${from.width / width}, ${from.height / height})`;
    const duration = 400;
    cover.current.animate([{ transform: start }, { transform: "none" }], { duration, easing: "cubic-bezier(0.3, 0.9, 0.25, 1)" });
    cover.current.parentElement.animate([{ zIndex: 2 }, { zIndex: 2 }], duration); // Over the words on its way
  }, [from]);
  // The album page's own answer, so both show the same total. Until it's in, or if it fails, the chart's.
  const { data: counted } = useQuery({ queryKey: ["album", item.albumId], queryFn: fetchAlbum, enabled: !chart && item.isTop }); // Further down, the chart's own total saves a lookup
  const days = useDaily();
  const daily = days[item.id] ?? (item.isTop || chart ? undefined : item.daily);
  const scale = chart
    ? songLine(place.lines, current, item.day)
    : item.isTop ? counted && albumLine(current, counted.tracks, item.date) : totalLine(current, item.streams, item.date);

  // The next cover is ready before a click asks for it.
  useEffect(() => {
    const preload = setTimeout(() => {
      new Image().src = heroCover(items[(current + 1) % items.length].image);
    }, 700);
    return () => clearTimeout(preload);
  }, [current, items]);

  // All of them small, so a quick slide shows every one
  useEffect(() => {
    const preload = setTimeout(() => items.forEach(({ image }) => (new Image().src = image)), 1200);
    return () => clearTimeout(preload);
  }, [items]);

  return (
    <div className={`dh ${isFlicked ? "is-flicked" : ""} ${from ? "is-grown" : ""} ${isBack ? "is-back" : ""}`} ref={area}>
      <AlbumLink {...item.album} className="dh-cover" {...flick}>
        {() => (
          <>
            <img src={isFlicked ? last : heroCover(last)} alt="" />
            <img key={item.id} ref={cover} className="hp-slide" style={{ backgroundImage: `url("${item.image}")` }} src={isFlicked && rested !== item.image ? item.image : heroCover(item.image)} alt={`${item.name} by ${item.artist}`} fetchpriority="high" />
          </>
        )}
      </AlbumLink>
      {song && (
        <button type="button" className="dh-cover-play" aria-label={`${isPlaying ? "Pause" : "Play"} ${song.name}`} onClick={() => preview.from(songs).toggle(song.preview)}>
          <PlayMark isPlaying={isPlaying} />
        </button>
      )}

      <Ruler key={`${items.length} ${isSongs} ${region}`} className="dh-ruler" count={items.length} index={current} onPick={cut} name={isSongs ? "Trending songs" : "Trending albums"} label={(index) => `#${index + 1}`} loops />

      <div className="dh-info">
        <div className="dh-lists" onPointerEnter={() => setWanted(true)}>
          <div className="dh-regions" role="group" aria-label="Which ones">
            {Object.entries(PLACES).filter(([, { lines }]) => lines || !isSongs).map(([key, { name }]) => (
              <button key={key} type="button" aria-pressed={key === region} onClick={() => choose(isSongs, key)}>{name}</button>
            ))}
          </div>
          {!isError && (
            <div className="dh-kinds" role="group" aria-label="What's trending">
              {["Albums", "Songs"].map((name, index) => (
                <button key={name} type="button" aria-pressed={isSongs === (index === 1)} onClick={() => choose(index === 1)}>{name}</button>
              ))}
            </div>
          )}
        </div>
        <div className="dh-flick" {...flick}>
          <div key={item.id} className="dh-album">
            <p className="ap-kind">Trending #{current + 1} of {items.length}{move && <span className="chart-move">{inWords(move)}</span>}</p>
            <p className="dh-all">{chart ? `Most streamed songs ${place.where}` : place.albums}</p>
            <h1 className="ap-title" style={linesOf(item.name)}>{item.name}</h1>
            <p className="ap-kind">
              {item.artistId ? (
                <Link className="txtx1" to={`/artistinfo?id=${item.artistId}`}>{item.artist}</Link>
              ) : (
                <span className="txtx1 is-plain">{item.artist}</span>
              )}
            </p>
            {chart ? <RateSong key={item.id} song={item} className="dh-rate" hasStars /> : <RateLine key={item.id} album={item.raw} className="dh-rate" />}
            <div className="dh-count">
              <span className="dh-spot" aria-hidden="true" />
              <h2>{chart ? `Streams in one day, ${dayLabel(chart.date)}:` : "Total streams:"}</h2>
              <strong className="hp-number">{(chart ? item.day : counted?.total || item.streams).toLocaleString()}</strong>
              {chart ? (
                <p className="ap-from">Spotify streams {place.where}</p>
              ) : (
                <p className="ap-from">Spotify streams{!counted?.total && ` · updated ${updatedLabel}`}{daily && <> · <PastDay daily={daily} /></>}</p>
              )}
              <p className="dh-scale">{scale}</p>
            </div>
            <div className="dh-links">
              {song && (
                <button type="button" className="dh-play" aria-label={`${isPlaying ? "Pause" : "Play"} ${song.name}`} onClick={() => preview.from(songs).toggle(song.preview)}>
                  <PlayMark isPlaying={isPlaying} />
                  <span className="dh-song">{isPlaying ? "pause" : "play"} {song.name}</span>
                  <span className="dh-short">{isPlaying ? "pause" : "play"}</span>
                </button>
              )}
              <AlbumLink {...item.album} className="dh-see">
                {(message) => (
                  <>
                    <span>{message ?? (chart ? "see the album" : "see the streams")}</span>
                    <Arrow />
                  </>
                )}
              </AlbumLink>
              {chart ? <AddButton song={toSong(item)} label className="sb is-pill" /> : <SaveButton kind="album" item={item.raw} look="pill" />}
            </div>
          </div>
        </div>

        {lead}
      </div>
    </div>
  );
}
