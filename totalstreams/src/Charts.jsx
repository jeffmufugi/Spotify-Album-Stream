import { useState } from "react";
import { before, newReleases, streamedAlbums, topSongs, trending, trendingSongs } from "./charts.json";
import { movesOf } from "./chartMoves";
import TopAlbums from "./TopAlbums";
import TopSongs from "./TopSongs";
import TopVideos from "./TopVideos";

const SHORT = 10;
const MOST = 20;
const knownAlbums = new Map([...trending, ...newReleases].map((album) => [album.albumId, album]));
const moves = movesOf(trendingSongs.map(({ id }) => id), before?.songs);
const LISTS = ["Trending songs", "Trending videos", "All-time songs", "All-time albums"];

// Every chart in one place, one at a time: ten rows, or twenty.
export default function Charts({ daily, preview }) {
  const [chosen, setChosen] = useState(LISTS[0]);
  const [isLong, setLong] = useState(false);
  const most = isLong ? MOST : SHORT;
  return (
    <section className="hp-section ap-tracks hp-songs">
      <h2 className="tour-title">Charts</h2>
      <div className="hp-genres" role="group" aria-label="Chart" style={{ marginTop: 14 }}>
        {LISTS.map((name) => (
          <button key={name} type="button" aria-pressed={name === chosen} onClick={() => setChosen(name)}>{name}</button>
        ))}
      </div>
      {chosen === LISTS[0] && <TopSongs key={chosen} songs={trendingSongs.slice(0, most)} knownAlbums={knownAlbums} preview={preview} daily={daily} moves={moves} />}
      {chosen === LISTS[1] && <TopVideos most={most} />}
      {chosen === LISTS[2] && <TopSongs key={chosen} songs={topSongs.slice(0, most)} knownAlbums={knownAlbums} preview={preview} />}
      {chosen === LISTS[3] && <TopAlbums albums={streamedAlbums.slice(0, most)} />}
      <button type="button" className="tour-all" aria-expanded={isLong} onClick={() => setLong(!isLong)}><span className="line">show {isLong ? "less" : `the top ${MOST}`}</span></button>
    </section>
  );
}
