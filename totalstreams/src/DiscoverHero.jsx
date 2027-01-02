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
import Place from "./Place";
import PlayMark from "./PlayMark";
import RateLine, { RateSong } from "./RateLine";
import SaveButton from "./SaveButton";
import { openAt, rememberSeen } from "./seenTop";
import { songByPreview, toSong } from "./songPool";
import useDaily from "./useDaily";
import useFlick from "./useFlick";
import useNextCover from "./useNextCover";
import usePlaces, { dayLabel } from "./usePlaces";
import useSlideshow from "./useSlideshow";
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
  us: { name: "US", where: "in the US", albums: "Most played new albums in the US, on Apple Music", lines: US_LINES },
  new: { name: "Just out", albums: "Most streamed albums from the past 45 days" }, // Only albums
};
const TURN = 8000;
const PICKED_TURN = 20000; // After they picked one themselves
const HOLDS = ".dh-info :is(button, a, .dh-rate, .dh-lists, .dh-links)";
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

// The trending albums, or the day's top songs, from number one down, each with its whole cover.
export default function DiscoverHero({ preview }) {
  // The last album stays underneath while the next one slides over it. A flick is a clean cut instead.
  // `from` is where the small cover was that grows into it, and `isBack` comes in from the left.
  const [{ current, last, isFlicked, from, isBack, isPicked }, setSlide] = useState(() => {
    const current = openAt(ALBUMS.global.map(({ id }) => id));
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
  const show = (index, isPicked = false) => setSlide({ current: index, last: item.image, isPicked });
  const { isHeld, stop, area, button } = useSlideshow(item.id, HOLDS);
  const flick = useFlick(items, item, (next) => {
    if (next === item) return;
    setSlide({ current: items.indexOf(next), last: next.image, isFlicked: true, isPicked: true });
  });
  const choose = (wantsSongs, where = region) => {
    const place = wantsSongs && where === "new" ? "global" : where;
    setWanted(true);
    setSongs(wantsSongs);
    setRegion(place);
    if (wantsSongs) show(0, true); // They open on one they haven't seen once they're in
    else show(openAt(ALBUMS[place].map(({ id }) => id)), true);
  };
  useEffect(() => {
    if (chart) setSlide(({ last }) => ({ current: openAt(chart.songs.map(({ id }) => id)), last, isPicked: true }));
  }, [chart]);
  useEffect(() => rememberSeen(item.id), [item.id]);
  const isPlaying = !!song && preview.url === song.preview;
  const isPaused = isPlaying || isHeld;
  const at = (step) => (current + step + items.length) % items.length;
  const step = (by, from = null) => {
    countSection("used", "top");
    setSlide({ current: at(by), last: item.image, isBack: by < 0, from: by > 0 ? from : null, isPicked: true });
  };
  const lead = useNextCover({
    area: area.ref,
    index: current,
    next: items[at(1)],
    previous: items[at(-1)],
    step,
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

  // Shows each album for 8 seconds, or as long as its song plays or the visitor is on it, and longer when they picked it themselves.
  useEffect(() => {
    if (isPaused) return;
    const advance = setTimeout(() => show((current + 1) % items.length), isPicked ? PICKED_TURN : TURN);
    return () => clearTimeout(advance);
  }, [current, items, isPaused, isPicked]);

  // The next cover is ready before a click asks for it.
  useEffect(() => {
    const preload = setTimeout(() => {
      new Image().src = heroCover(items[(current + 1) % items.length].image);
    }, 700);
    return () => clearTimeout(preload);
  }, [current, items]);

  // The covers a flick away
  useEffect(() => {
    for (const step of [-2, -1, 1, 2]) new Image().src = items[(current + step + items.length) % items.length].image;
  }, [current, items]);

  return (
    <div className={`dh ${isFlicked ? "is-flicked" : ""} ${from ? "is-grown" : ""} ${isBack ? "is-back" : ""}`} {...area}>
      <AlbumLink {...item.album} className="dh-cover" {...flick}>
        {() => (
          <>
            <img src={isFlicked ? last : heroCover(last)} alt="" />
            <img key={item.id} ref={cover} className="hp-slide" style={{ backgroundImage: `url("${item.image}")` }} src={heroCover(item.image)} alt={`${item.name} by ${item.artist}`} fetchpriority="high" />
            <Place count={items.length} index={current} />
          </>
        )}
      </AlbumLink>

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
            {chart ? <RateSong song={item} className="dh-rate" onRate={stop} /> : <RateLine album={item.raw} className="dh-rate" onRate={stop} />}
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

        <section className="dh-next">
          <div key={item.id} className="hp-progress" style={isPaused ? { animation: "none" } : { animationDuration: `${isPicked ? PICKED_TURN : TURN}ms` }} />
          <div className="hp-upnext">
            <h2>Up next:</h2>
            <div className="dh-steps">
              {button}
              <button type="button" className="dh-step is-back" aria-label="Previous" onClick={() => step(-1)}><Arrow /></button>
              <button type="button" className="dh-step" aria-label="Next" onClick={() => step(1)}><Arrow /></button>
            </div>
          </div>
          <ol>
            {items.slice(1).map((_, step) => {
              const index = (current + step + 1) % items.length;
              const other = items[index];
              return (
                <li key={other.id}>
                  <img src={other.image} alt="" loading="lazy" />
                  <button type="button" className="ap-open" onClick={() => show(index, true)}><span className="line">{other.name}</span></button>
                  <span className="dh-by">{other.artist}</span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
