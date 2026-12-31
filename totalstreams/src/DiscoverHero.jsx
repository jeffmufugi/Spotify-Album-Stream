import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { fetchAlbum, heroCover } from "./api";
import Arrow from "./Arrow";
import { inWords, movesOf } from "./chartMoves";
import { before, trending, updated } from "./charts.json";
import CountUp from "./CountUp";
import PastDay from "./PastDay";
import PlayMark from "./PlayMark";
import SaveButton from "./SaveButton";
import { songByPreview } from "./songPool";
import useDaily from "./useDaily";
import useSlideshow from "./useSlideshow";
import "./DiscoverHero.css";

const updatedLabel = new Date(updated).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const moves = movesOf(trending.map(({ albumId }) => albumId), before?.albums);
const songOf = ({ song }) => songByPreview.get(song?.apple?.preview);
const songs = trending.map(songOf).filter(Boolean);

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

// The week's trending albums, from number one down, each with its whole cover.
export default function DiscoverHero({ preview }) {
  // The last album stays underneath while the next one slides over it.
  const [{ current, last }, setSlide] = useState({ current: 0, last: 0 });
  const show = (index) => setSlide((slide) => ({ current: index, last: slide.current }));
  const album = trending[current];
  const song = songOf(album);
  const isPlaying = !!song && preview.url === song.preview;
  const { isHeld, area, button } = useSlideshow(current);
  const isPaused = isPlaying || isHeld;
  // The album page's own answer, so both show the same total. Until it's in, or if it fails, the chart's.
  const { data: counted } = useQuery({ queryKey: ["album", album.albumId], queryFn: fetchAlbum });
  const move = moves.get(album.albumId);
  const daily = useDaily()[album.albumId];

  // Shows each album for 10 seconds, or as long as its song plays or the visitor is on it, and fetches the next cover halfway through.
  useEffect(() => {
    if (isPaused) return;
    const next = (current + 1) % trending.length;
    const preload = setTimeout(() => {
      new Image().src = heroCover(trending[next].image);
    }, 5000);
    const advance = setTimeout(() => show(next), 10000);
    return () => {
      clearTimeout(preload);
      clearTimeout(advance);
    };
  }, [current, isPaused]);

  return (
    <div className="dh" {...area}>
      <Link to={`/album?id=${album.albumId}`} state={album} className="dh-cover">
        <img src={heroCover(trending[last].image)} alt="" />
        <img key={album.albumId} className="hp-slide" src={heroCover(album.image)} alt={`${album.name} by ${album.artist}`} fetchpriority="high" />
      </Link>

      <div className="dh-info">
        <div key={album.albumId} className="dh-album">
          <p className="ap-kind">Trending #{current + 1}{move && <span className="chart-move">{inWords(move)}</span>}</p>
          <p className="dh-all">Across all genres</p>
          <h1 className="ap-title" style={linesOf(album.name)}>{album.name}</h1>
          <p className="ap-kind">
            {album.artistId ? (
              <Link className="txtx1" to={`/artistinfo?id=${album.artistId}`}>{album.artist}</Link>
            ) : (
              <span className="txtx1 is-plain">{album.artist}</span>
            )}
          </p>
          <div className="dh-count">
            <h2>Total streams:</h2>
            <CountUp value={counted?.total || album.streams} />
            <p className="ap-from">Spotify streams{!counted?.total && ` · updated ${updatedLabel}`}{daily && <> · <PastDay daily={daily} /></>}</p>
          </div>
          <div className="dh-links">
            {song && (
              <button type="button" className="dh-play" aria-label={`${isPlaying ? "Pause" : "Play"} ${song.name}`} onClick={() => preview.from(songs).toggle(song.preview)}>
                <PlayMark isPlaying={isPlaying} />
                <span className="dh-song">{isPlaying ? "pause" : "play"} {song.name}</span>
                <span className="dh-short">{isPlaying ? "pause" : "play"}</span>
              </button>
            )}
            <Link to={`/album?id=${album.albumId}`} state={album} className="dh-see">
              <span>see the streams</span>
              <Arrow />
            </Link>
            <SaveButton kind="album" item={album} look="pill" />
          </div>
        </div>

        <section className="dh-next">
          <div key={current} className="hp-progress" style={isPaused ? { animation: "none" } : undefined} />
          <div className="hp-upnext">
            <h2>Up next:</h2>
            {button}
          </div>
          <ol>
            {trending.slice(1).map((_, step) => {
              const index = (current + step + 1) % trending.length;
              const item = trending[index];
              return (
                <li key={item.albumId}>
                  <img src={item.image} alt="" loading="lazy" />
                  <button type="button" className="ap-open" onClick={() => show(index)}><span className="line">{item.name}</span></button>
                  <span className="dh-by">{item.artist}</span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
