import { useEffect, useRef } from "react";
import { countCulture } from "./count";
import Footer from "./Footer";
import MenuBar from "./Menu";
import Part from "./Part";
import SongStory from "./SongStory";
import Stories from "./Stories";
import usePageTitle from "./usePageTitle";
import usePreview from "./usePreview";
import "./AlbumPage.css";
import "./Home.css";
import "./News.css";

// Culture has two things to get lost in: stories and videos that open right there, and the stories behind songs.
export default function NewsPage() {
  usePageTitle("Culture");
  const preview = usePreview();
  const counted = useRef(new Set()); // Each kind counts once per look at the page
  const countOnce = (item) => {
    if (counted.current.has(item)) return;
    counted.current.add(item);
    countCulture(item);
  };
  useEffect(() => countOnce("culture"), []);

  return (
    <div className="ap hp np">
      <main>
        <h1 className="np-heading">Culture</h1>
        <Part name="talk"><Stories onSee={countOnce} /></Part>
        <Part name="song"><SongStory preview={preview} /></Part>
      </main>
      <Footer>
        30-second previews provided courtesy of iTunes. <a className="np-credit" href="https://currentsapi.services/" target="_blank" rel="noreferrer">
          <span className="line">Powered by Currents News API</span>
        </a>
      </Footer>
      <MenuBar />
    </div>
  );
}
