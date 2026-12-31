import Footer from "./Footer";
import { SOURCES } from "./inScale";
import MenuBar from "./Menu";
import { Fragment, useState, useEffect } from "react";
import AlbumRow from "./AlbumRow";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
// Chart data saved by `npm run charts`, so home page visits use no RapidAPI requests.
import { before, trending, newReleases, topAlbums, topSongs, trendingSongs, streamedAlbums, tours, dcShows } from "./charts.json";
import { movesOf } from "./chartMoves";
import DiscoverHero from "./DiscoverHero";
import GameTeaser from "./GameTeaser";
import Mix from "./Mix";
import MusicVideos from "./MusicVideos";
import OnTour from "./OnTour";
import Today from "./Today";
import TopAlbums from "./TopAlbums";
import TopSongs from "./TopSongs";
import TopVideos from "./TopVideos";
import VibeTeaser from "./VibeTeaser";
import useDiscoverMix from "./useDiscoverMix";
import useDaily from "./useDaily";
import usePreview from "./usePreview";

const knownAlbums = new Map([...trending, ...newReleases, ...topAlbums].map((album) => [album.albumId, album]));
const songMoves = movesOf(trendingSongs.map(({ id }) => id), before?.songs);

export default function HomePage() {
  usePageTitle("Discover");
  const [isMixUsed, setMixUsed] = useState(false);
  const { songs, isPersonal, hasArtists } = useDiscoverMix(isMixUsed);
  const [mixAt, setMixAt] = useState(0);
  const preview = usePreview();
  const daily = useDaily();
  const playMix = (index) => {
    setMixUsed(true);
    setMixAt(index);
    preview.from(songs).toggle(songs[index].preview);
  };
  // The player may move on by itself, or from its own buttons.
  const playingAt = preview.url ? songs.findIndex((song) => song.preview === preview.url) : -1;
  useEffect(() => {
    if (playingAt >= 0) setMixAt(playingAt);
  }, [playingAt]);
  return (
    <div className="ap hp is-discover">
      <main>
        <DiscoverHero preview={preview} />
        <Today />

        <AlbumRow title="New releases" albums={newReleases} />
        <GameTeaser />
        <VibeTeaser />
        <OnTour tours={tours} local={dcShows} />
        <Mix songs={songs} isPersonal={isPersonal} hasArtists={hasArtists} current={mixAt} preview={preview} onPlay={playMix} />

        <TopSongs title="Trending songs:" songs={trendingSongs} knownAlbums={knownAlbums} preview={preview} daily={daily} moves={songMoves} />
        <MusicVideos />
        <TopVideos />

        <AlbumRow title="Popular albums" albums={topAlbums} />
        <TopSongs title="Most streamed songs:" songs={topSongs} knownAlbums={knownAlbums} preview={preview} />
        <TopAlbums albums={streamedAlbums.slice(0, 20)} />
      </main>

      <Footer>
        30-second previews provided courtesy of iTunes. Daily streams from <a href="https://kworb.net" target="_blank" rel="noreferrer">Kworb</a>. Comparisons use the 2025 reports by {SOURCES.map(([name, url], index) => (
          <Fragment key={name}>{index > 0 && (index < SOURCES.length - 1 ? ", " : " and ")}<a href={url} target="_blank" rel="noreferrer">{name}</a></Fragment>
        ))}.
      </Footer>
      <MenuBar />
    </div>
  );
}
