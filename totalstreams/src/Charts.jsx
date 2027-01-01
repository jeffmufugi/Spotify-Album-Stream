import { useState } from "react";
import { before, newReleases, streamedAlbums, topSongs, trending, trendingSongs } from "./charts.json";
import ChartGame from "./ChartGame";
import { movesOf } from "./chartMoves";
import TopAlbums from "./TopAlbums";
import TopSongs from "./TopSongs";
import TopVideos from "./TopVideos";

const MOST = 20;
const knownAlbums = new Map([...trending, ...newReleases].map((album) => [album.albumId, album]));
const moves = movesOf(trendingSongs.map(({ id }) => id), before?.songs);
// The ones with streams can be put in order.
const LISTS = { "New songs": trendingSongs, "All-time songs": topSongs, "All-time albums": streamedAlbums, Videos: null };
const [SONGS, ALL_TIME, ALBUMS, VIDEOS] = Object.keys(LISTS);

// Every chart in one place, one at a time: first five of it to put in order, and then the whole top twenty.
export default function Charts({ daily, preview }) {
  const [chosen, setChosen] = useState(SONGS);
  const [isOpen, setOpen] = useState(false);
  const list = LISTS[chosen];
  const showsChart = isOpen || !list;
  return (
    <section className="hp-section ap-tracks hp-songs pl">
      <div className="pl-top">
        <div>
          <p className="ap-kind">Charts</p>
          <h2 className="tour-title" data-nav="Charts">Which one is bigger?</h2>
        </div>
        <div className="hp-genres" role="group" aria-label="Chart">
          {Object.keys(LISTS).map((name) => (
            <button key={name} type="button" aria-pressed={name === chosen} onClick={() => setChosen(name)}>{name}</button>
          ))}
        </div>
      </div>
      {list && (
        <ChartGame key={`game ${chosen}`} list={list}>
          <button type="button" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}><span>{isOpen ? "hide the chart" : `see the top ${MOST}`}</span></button>
        </ChartGame>
      )}
      {showsChart && chosen === SONGS && <TopSongs key={chosen} songs={trendingSongs.slice(0, MOST)} knownAlbums={knownAlbums} preview={preview} daily={daily} moves={moves} />}
      {showsChart && chosen === ALL_TIME && <TopSongs key={chosen} songs={topSongs.slice(0, MOST)} knownAlbums={knownAlbums} preview={preview} />}
      {showsChart && chosen === ALBUMS && <TopAlbums albums={streamedAlbums.slice(0, MOST)} />}
      {chosen === VIDEOS && <TopVideos most={MOST} />}
    </section>
  );
}
