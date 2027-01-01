import { Fragment } from "react";
import Charts from "./Charts";
import Comebacks from "./Comebacks";
// Chart data saved by `npm run charts`, so home page visits use no RapidAPI requests.
import { dcShows, tours } from "./charts.json";
import DiscoverHero from "./DiscoverHero";
import Footer from "./Footer";
import { SOURCES } from "./inScale";
import MenuBar from "./Menu";
import Mix from "./Mix";
import NewReleases from "./NewReleases";
import OnTour from "./OnTour";
import Part from "./Part";
import Today from "./Today";
import useDaily from "./useDaily";
import usePageTitle from "./usePageTitle";
import usePreview from "./usePreview";
import YourYear from "./YourYear";
import "./AlbumPage.css";
import "./Home.css";

// Each part gives the visitor something to do, and none repeats another. The names are what the admin page counts.
export default function HomePage() {
  usePageTitle("Discover");
  const preview = usePreview();
  const daily = useDaily();
  return (
    <div className="ap hp is-discover">
      <main>
        <Part name="top"><DiscoverHero preview={preview} /></Part>
        <Part name="artists"><Today /></Part>
        <Part name="year"><YourYear preview={preview} /></Part>
        <Part name="lane"><Mix preview={preview} /></Part>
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
