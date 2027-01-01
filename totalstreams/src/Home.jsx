import { Fragment, useEffect, useState } from "react";
import Charts from "./Charts";
import Comebacks from "./Comebacks";
// Chart data saved by `npm run charts`, so home page visits use no RapidAPI requests.
import { dcShows, tours } from "./charts.json";
import DiscoverHero from "./DiscoverHero";
import Footer from "./Footer";
import { SOURCES } from "./inScale";
import { rememberHeard } from "./laneHeard";
import MenuBar from "./Menu";
import Mix from "./Mix";
import NewReleases from "./NewReleases";
import OnTour from "./OnTour";
import Part from "./Part";
import Today from "./Today";
import useDaily from "./useDaily";
import useDiscoverMix from "./useDiscoverMix";
import usePageTitle from "./usePageTitle";
import usePreview from "./usePreview";
import YourYear from "./YourYear";
import "./AlbumPage.css";
import "./Home.css";

// Each part gives the visitor something to do, and none repeats another. The names are what the admin page counts.
export default function HomePage() {
  usePageTitle("Discover");
  const [isMixUsed, setMixUsed] = useState(false);
  const { songs, isPersonal, hasArtists } = useDiscoverMix(isMixUsed);
  const [mixAt, setMixAt] = useState(0);
  const preview = usePreview();
  const daily = useDaily();
  const playMix = (index) => {
    setMixUsed(true);
    rememberHeard(songs[mixAt]); // Also the one they skip from
    setMixAt(index);
    preview.from(songs).toggle(songs[index].preview);
  };
  // The player may move on by itself, or from its own buttons.
  const playingAt = preview.url ? songs.findIndex((song) => song.preview === preview.url) : -1;
  useEffect(() => {
    if (playingAt >= 0) setMixAt(playingAt);
  }, [playingAt]);
  useEffect(() => {
    if (isMixUsed) rememberHeard(songs[mixAt]);
  }, [isMixUsed, songs, mixAt]);
  return (
    <div className="ap hp is-discover">
      <main>
        <Part name="top"><DiscoverHero preview={preview} /></Part>
        <Part name="artists"><Today /></Part>
        <Part name="year"><YourYear preview={preview} /></Part>
        <Part name="lane"><Mix songs={songs} isPersonal={isPersonal} hasArtists={hasArtists} current={mixAt} preview={preview} onPlay={playMix} /></Part>
        <Part name="comebacks"><Comebacks preview={preview} /></Part>
        <Part name="tour"><OnTour tours={tours} local={dcShows} /></Part>
        <Part name="new"><NewReleases preview={preview} /></Part>
        <Part name="charts"><Charts daily={daily} preview={preview} /></Part>
      </main>

      <Footer>
        30-second previews provided courtesy of iTunes. Daily streams from <a href="https://kworb.net" target="_blank" rel="noreferrer">Kworb</a>. Each year&apos;s songs from Billboard, by way of <a href="https://en.wikipedia.org/wiki/Billboard_Year-End" target="_blank" rel="noreferrer">Wikipedia</a>. Comparisons use the 2025 reports by {SOURCES.map(([name, url], index) => (
          <Fragment key={name}>{index > 0 && (index < SOURCES.length - 1 ? ", " : " and ")}<a href={url} target="_blank" rel="noreferrer">{name}</a></Fragment>
        ))}.
      </Footer>
      <MenuBar />
    </div>
  );
}
