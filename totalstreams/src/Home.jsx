import Footer from "./Footer";
import MenuBar from "./Menu";
import { useState, useEffect } from "react";
import AlbumRow from "./AlbumRow";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
// Chart data saved by `npm run charts`, so home page visits use no RapidAPI requests.
import { trending, newReleases, topAlbums, topSongs, trendingSongs, streamedAlbums, tours, dcShows } from "./charts.json";
import DiscoverHero from "./DiscoverHero";
import GameTeaser from "./GameTeaser";
import Mix from "./Mix";
import MusicVideos from "./MusicVideos";
import OnTour from "./OnTour";
import Today from "./Today";
import TopAlbums from "./TopAlbums";
import TopSongs from "./TopSongs";
import TopVideos from "./TopVideos";
import { rotate, useTurn } from "./rotation";
import VibeTeaser from "./VibeTeaser";
import useDiscoverMix from "./useDiscoverMix";
import useDaily from "./useDaily";
import usePreview from "./usePreview";

const knownAlbums = new Map([...trending, ...newReleases, ...topAlbums].map((album) => [album.albumId, album]));

export default function HomePage() {
  usePageTitle("Discover");
  const turn = useTurn();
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

        <AlbumRow title="New releases" albums={rotate(newReleases, turn)} />
        <GameTeaser />
        <VibeTeaser />
        <OnTour tours={tours} local={dcShows} />
        <Mix songs={songs} isPersonal={isPersonal} hasArtists={hasArtists} current={mixAt} preview={preview} onPlay={playMix} />

        <TopSongs title="Trending songs:" songs={trendingSongs} knownAlbums={knownAlbums} preview={preview} daily={daily} />
        <MusicVideos />
        <TopVideos />

        <AlbumRow title="Popular albums" albums={rotate(topAlbums, turn)} />
        <TopSongs title="Most streamed songs:" songs={topSongs} knownAlbums={knownAlbums} preview={preview} />
        <TopAlbums albums={streamedAlbums.slice(0, 20)} />
      </main>

      <Footer>
        30-second previews from Apple Music. Past-day streams from <a href="https://kworb.net" target="_blank" rel="noreferrer">Kworb</a>.
      </Footer>
      <MenuBar />
    </div>
  );
}
