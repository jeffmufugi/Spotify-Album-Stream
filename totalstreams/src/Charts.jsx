import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { songKey } from "./appleMusic";
import CoverWall from "./CoverWall";
import { albumLists, before, mix, moreAlbums, newReleases, streamedAlbums, topSongs, trending, trendingSongs } from "./charts.json";
import { movesOf } from "./chartMoves";
import { findNewSongs } from "./feed";
import { toSong } from "./songPool";
import TopAlbums from "./TopAlbums";
import TopSongs from "./TopSongs";
import TopVideos from "./TopVideos";
import useNear from "./useNear";

const FEW = 10;
const MOST = 50;
const knownAlbums = new Map([...trending, ...newReleases].map((album) => [album.albumId, album]));
const moves = movesOf(trendingSongs.map(({ id }) => id), before?.songs);

// The latest albums, without the ones at the top of the page, and a song of each to play.
const titleOf = ({ name, artist }) => `${songKey(name)} ${artist}`; // Some albums are out more than once
const onTop = new Set(trending.map(titleOf));
const isJustOut = new Set(albumLists.new);
const justOut = moreAlbums.filter(({ albumId }) => isJustOut.has(albumId)).map((album) => ({ ...album, streams: undefined })); // They show the day they came out
const latest = [...new Map([...newReleases, ...justOut].map((album) => [titleOf(album), album])).values()].sort((a, b) => b.date - a.date).filter((album) => !onTop.has(titleOf(album))).slice(0, MOST);
const known = new Map([...mix, ...trendingSongs, ...justOut.map(({ song }) => song)].filter(({ apple }) => apple?.preview).map((song) => [song.albumId, toSong(song)]));

const NOTES = {
  "Biggest No. 1s": "Each cover is as big as what it sold in its first week at No. 1 in the US in the past year, sales and streams counted together · From Billboard, by way of Wikipedia",
  "New albums": "Newest first · 30-second previews provided courtesy of iTunes",
  "Top songs": "Spotify streams · 30-second previews provided courtesy of iTunes",
  "All-time songs": "Spotify streams · 30-second previews provided courtesy of iTunes",
  "All-time albums": "Spotify streams, all songs on the album added up",
  Videos: "Views on YouTube",
};
const [WALL, NEW, SONGS, ALL_TIME, ALBUMS, VIDEOS] = Object.keys(NOTES);
const SIZES = { [WALL]: 0, [NEW]: latest.length, [SONGS]: trendingSongs.length, [ALL_TIME]: topSongs.length, [ALBUMS]: streamedAlbums.length, [VIDEOS]: MOST };

// The year's biggest albums as a wall, then what's new and every chart as quiet lists, one at a time: ten of it, and then all.
export default function Charts({ daily, preview }) {
  const [chosen, setChosen] = useState(WALL);
  const [isOpen, setOpen] = useState(false);
  const [near, isNear] = useNear("charts");
  const most = isOpen ? MOST : FEW;
  const unknown = latest.slice(0, most).filter(({ albumId }) => !known.has(albumId));
  const { data: found = {} } = useQuery({
    queryKey: ["newReleaseSongs", unknown.map(({ albumId }) => albumId).join()],
    queryFn: () => findNewSongs(unknown),
    enabled: isNear && chosen === NEW && unknown.length > 0,
    placeholderData: (previous) => previous,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  return (
    <section className="hp-section ap-tracks hp-songs cl" ref={near}>
      <div className="cl-top">
        <h2 className="tour-title" data-nav="Charts">New and charting</h2>
        <div className="hp-genres" role="group" aria-label="Chart">
          {Object.keys(NOTES).map((name) => (
            <button key={name} type="button" aria-pressed={name === chosen} onClick={() => setChosen(name)}>{name}</button>
          ))}
        </div>
      </div>
      {chosen === WALL && <CoverWall preview={preview} />}
      {chosen === NEW && <TopAlbums albums={latest.slice(0, most)} songOf={({ albumId }) => known.get(albumId) ?? found[albumId]} preview={preview} />}
      {chosen === SONGS && <TopSongs songs={trendingSongs.slice(0, most)} knownAlbums={knownAlbums} preview={preview} daily={daily} moves={moves} />}
      {chosen === ALL_TIME && <TopSongs songs={topSongs.slice(0, most)} knownAlbums={knownAlbums} preview={preview} />}
      {chosen === ALBUMS && <TopAlbums albums={streamedAlbums.slice(0, most)} preview={preview} />}
      {chosen === VIDEOS && <TopVideos most={most} />}
      <div className="cl-end">
        {SIZES[chosen] > FEW && <div className="ap-links"><button type="button" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}><span>{isOpen ? "show fewer" : chosen === VIDEOS ? "see more" : `see all ${Math.min(MOST, SIZES[chosen])}`}</span></button></div>}
        <p className="cl-note">{NOTES[chosen]}</p>
      </div>
    </section>
  );
}
