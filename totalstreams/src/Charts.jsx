import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { songKey } from "./appleMusic";
import ChartSlide from "./ChartSlide";
import CoverWall from "./CoverWall";
import { albumLists, before, mix, moreAlbums, newReleases, streamedAlbums, topSongs, trending, trendingSongs } from "./charts.json";
import { movesOf } from "./chartMoves";
import { findNewSongs } from "./feed";
import Reader from "./Reader";
import { shortName } from "./songNames";
import { toSong } from "./songPool";
import TopAlbums from "./TopAlbums";
import TopSongs from "./TopSongs";
import TopVideos from "./TopVideos";
import { showDay } from "./tour";
import { trendingVideos } from "./trendingVideos";
import useNear from "./useNear";
import { dayLabel } from "./usePlaces";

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
  "Top songs": "Songs from the past year by US Spotify streams in the latest day, up to two per artist · Updated every day · 30-second previews provided courtesy of iTunes",
  "All-time songs": "Spotify streams · 30-second previews provided courtesy of iTunes",
  "All-time albums": "Spotify streams, all songs on the album added up",
  Videos: "Views on YouTube",
};
const [WALL, NEW, SONGS, ALL_TIME, ALBUMS, VIDEOS] = Object.keys(NOTES);
const shortOf = ({ name }) => name.replace(/\s*\([^)]*(deluxe|edition)[^)]*\)$/i, "");
const grouped = (number) => number.toLocaleString("en-US");
const place = (index) => `#${index + 1}`;

const songEntry = (song) => ({
  id: song.id,
  image: song.image,
  name: shortName(song.name),
  artist: song.artist,
  artistId: song.artistId,
  artists: song.artists,
  number: grouped(song.streams),
  note: "Spotify streams",
  song: toSong(song),
  page: { to: `/album?id=${song.albumId}`, state: knownAlbums.get(song.albumId) },
});
const albumEntry = (album) => ({
  id: album.albumId,
  image: album.image,
  name: shortName(shortOf(album)),
  artist: album.artist,
  artistId: album.artistId,
  number: album.streams ? grouped(album.streams) : showDay(new Date(album.date).toISOString()),
  note: album.streams ? "Spotify streams" : "the day it came out",
  album,
  page: { to: `/album?id=${album.albumId}`, state: album.date ? album : undefined },
});

// The year's biggest albums as a wall, then what's new and every chart, one at a time. The slider goes through each, and the whole
// list is a click away.
export default function Charts({ daily, preview }) {
  const [chosen, setChosen] = useState(WALL);
  const [isOpen, setOpen] = useState(false);
  const [playing, setPlaying] = useState(null); // A video
  const [near, isNear] = useNear("charts");
  const unknown = latest.filter(({ albumId }) => !known.has(albumId));
  const { data: found = {} } = useQuery({
    queryKey: ["newReleaseSongs", unknown.map(({ albumId }) => albumId).join()],
    queryFn: () => findNewSongs(unknown),
    enabled: isNear && chosen === NEW && unknown.length > 0,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  const { data: trendingNow, isError } = useQuery({ ...trendingVideos, enabled: chosen === VIDEOS });
  const videos = (trendingNow ?? []).slice(0, MOST);
  const songOf = ({ albumId }) => known.get(albumId) ?? found[albumId];
  const moving = trendingSongs.slice(0, MOST).map((song) => ({
    ...songEntry(song),
    ...(song.day && { number: grouped(song.day), note: `US streams on ${dayLabel(song.on)}` }),
    move: moves.get(song.id),
  }));
  const entries = {
    [NEW]: () => latest.map((album) => ({ ...albumEntry(album), song: songOf(album) })),
    [SONGS]: () => moving,
    [ALL_TIME]: () => topSongs.slice(0, MOST).map(songEntry),
    [ALBUMS]: () => streamedAlbums.slice(0, MOST).map(albumEntry),
    [VIDEOS]: () => videos.map((video) => ({ ...video, number: grouped(video.views), note: "views on YouTube", video })),
  }[chosen]?.();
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
      {chosen === VIDEOS && !trendingNow && <p className="tour-none" role="status">{isError ? "Couldn't load the videos. Try again in a moment." : "Loading…"}</p>}
      {entries?.length > 0 && (
        <ChartSlide
          key={chosen}
          entries={entries}
          name={chosen}
          label={chosen === NEW ? (index) => `${index + 1} of ${entries.length}` : place}
          preview={preview}
          isWide={chosen === VIDEOS}
          onOpen={chosen === VIDEOS ? ({ video }) => setPlaying(video) : undefined}
        />
      )}
      {isOpen && chosen === NEW && <TopAlbums albums={latest} songOf={songOf} preview={preview} />}
      {isOpen && chosen === SONGS && <TopSongs songs={trendingSongs.slice(0, MOST)} knownAlbums={knownAlbums} preview={preview} daily={daily} moves={moves} />}
      {isOpen && chosen === ALL_TIME && <TopSongs songs={topSongs.slice(0, MOST)} knownAlbums={knownAlbums} preview={preview} />}
      {isOpen && chosen === ALBUMS && <TopAlbums albums={streamedAlbums.slice(0, MOST)} preview={preview} />}
      {isOpen && chosen === VIDEOS && <TopVideos videos={videos} onPlay={setPlaying} />}
      {playing && <Reader kind="videos" items={videos} first={playing} onClose={() => setPlaying(null)} />}
      <div className="cl-end">
        {entries?.length > 0 && <div className="ap-links"><button type="button" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}><span>{isOpen ? "close the list" : "see the whole list"}</span></button></div>}
        <p className="cl-note">{NOTES[chosen]}</p>
      </div>
    </section>
  );
}
