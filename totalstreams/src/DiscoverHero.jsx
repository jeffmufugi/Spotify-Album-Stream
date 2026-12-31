import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import AddButton from "./AddButton";
import AlbumLink from "./AlbumLink";
import { fetchAlbum, heroCover } from "./api";
import Arrow from "./Arrow";
import { inWords, movesOf } from "./chartMoves";
import { before, trending, updated } from "./charts.json";
import CountUp from "./CountUp";
import { albumInScale, songInScale } from "./inScale";
import PastDay, { isFresh } from "./PastDay";
import PlayMark from "./PlayMark";
import SaveButton from "./SaveButton";
import { songByPreview, toSong } from "./songPool";
import { useDailyState } from "./useDaily";
import usePlaces, { dayLabel } from "./usePlaces";
import useSlideshow from "./useSlideshow";
import "./DiscoverHero.css";

const updatedLabel = new Date(updated).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const moves = movesOf(trending.map(({ albumId }) => albumId), before?.albums);

// What the section can show, each as { id, image, name, artist, artistId, move, song, album }, from number one down.
// `song` is what plays, and `album` leads to its page (see AlbumLink.jsx).
const ALBUMS = "Albums";
const albums = trending.map((album) => ({
  ...album,
  id: album.albumId,
  move: moves.get(album.albumId),
  song: songByPreview.get(album.song?.apple?.preview),
  album: { to: `/album?id=${album.albumId}`, state: album },
}));
const PLACES = { "Global songs": { key: "global", where: "worldwide" }, "US songs": { key: "us", where: "in the US", from: 5 } };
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

// The week's trending albums, or the day's top songs, from number one down, each with its whole cover.
export default function DiscoverHero({ preview }) {
  // The last album stays underneath while the next one slides over it.
  const [{ current, last }, setSlide] = useState({ current: 0, last: albums[0].image });
  const [chosen, setChosen] = useState(ALBUMS);
  const [isWanted, setWanted] = useState(false);
  const { data: places, isError } = usePlaces(isWanted);
  const place = PLACES[chosen];
  const chart = places?.[place?.key]; // The albums stay until it's in
  const items = useMemo(() => chart?.songs.slice(0, albums.length).map(toItem) ?? albums, [chart]);
  const songs = items.map(({ song }) => song).filter(Boolean);
  const item = items[current];
  const { song, move } = item;
  const show = (index) => setSlide({ current: index, last: item.image });
  const choose = (name) => {
    setWanted(true);
    setChosen(name);
    show(0);
  };
  const isPlaying = !!song && preview.url === song.preview;
  const { isHeld, area, button } = useSlideshow(item.id);
  const isPaused = isPlaying || isHeld;
  // The album page's own answer, so both show the same total. Until it's in, or if it fails, the chart's.
  const { data: counted } = useQuery({ queryKey: ["album", item.albumId], queryFn: fetchAlbum, enabled: !chart });
  const { items: dailies, isReady } = useDailyState();
  const daily = dailies[item.id];
  const albumDays = albums.map(({ id }) => (isFresh(dailies[id]) ? dailies[id].streams : undefined));
  const albumScale = isReady ? albumInScale(counted?.tracks, current, albumDays) : null; // Which line it gets depends on all of them
  const scale = chart ? songInScale(item.day, current, { hundredth: chart.hundredth, from: place.from }) : albumScale;

  // Shows each album for 10 seconds, or as long as its song plays or the visitor is on it, and fetches the next cover halfway through.
  useEffect(() => {
    if (isPaused) return;
    const next = (current + 1) % items.length;
    const preload = setTimeout(() => {
      new Image().src = heroCover(items[next].image);
    }, 5000);
    const advance = setTimeout(() => show(next), 10000);
    return () => {
      clearTimeout(preload);
      clearTimeout(advance);
    };
  }, [current, items, isPaused]);

  return (
    <div className="dh" {...area}>
      <AlbumLink {...item.album} className="dh-cover">
        {() => (
          <>
            <img src={heroCover(last)} alt="" />
            <img key={item.id} className="hp-slide" src={heroCover(item.image)} alt={`${item.name} by ${item.artist}`} fetchpriority="high" />
          </>
        )}
      </AlbumLink>

      <div className="dh-info">
        {!isError && (
          <div className="dh-lists" role="group" aria-label="What's trending" onPointerEnter={() => setWanted(true)}>
            {[ALBUMS, ...Object.keys(PLACES)].map((name) => (
              <button key={name} type="button" aria-pressed={name === chosen} onClick={() => choose(name)}>
                <span className="line">{name}</span>
              </button>
            ))}
          </div>
        )}
        <div key={item.id} className="dh-album">
          <p className="ap-kind">Trending #{current + 1}{move && <span className="chart-move">{inWords(move)}</span>}</p>
          <p className="dh-all">{chart ? `Most streamed songs ${place.where}` : "Across all genres"}</p>
          <h1 className="ap-title" style={linesOf(item.name)}>{item.name}</h1>
          <p className="ap-kind">
            {item.artistId ? (
              <Link className="txtx1" to={`/artistinfo?id=${item.artistId}`}>{item.artist}</Link>
            ) : (
              <span className="txtx1 is-plain">{item.artist}</span>
            )}
          </p>
          <div className="dh-count">
            <h2>{chart ? `Streams in one day, ${dayLabel(chart.date)}:` : "Total streams:"}</h2>
            <CountUp value={chart ? item.day : counted?.total || item.streams} />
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
            {chart ? <AddButton song={toSong(item)} label className="sb is-pill" /> : <SaveButton kind="album" item={trending[current]} look="pill" />}
          </div>
        </div>

        <section className="dh-next">
          <div key={item.id} className="hp-progress" style={isPaused ? { animation: "none" } : undefined} />
          <div className="hp-upnext">
            <h2>Up next:</h2>
            {button}
          </div>
          <ol>
            {items.slice(1).map((_, step) => {
              const index = (current + step + 1) % items.length;
              const other = items[index];
              return (
                <li key={other.id}>
                  <img src={other.image} alt="" loading="lazy" />
                  <button type="button" className="ap-open" onClick={() => show(index)}><span className="line">{other.name}</span></button>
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
