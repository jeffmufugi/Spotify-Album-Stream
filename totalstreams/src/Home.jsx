import MenuBar from "./Menu";
import sp from "./assets/sp.png";
import { heroCover } from "./api";
import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import AlbumRow from "./AlbumRow";
import Arrow from "./Arrow";
import "./AlbumPage.css";
import "./Home.css";
// Chart data saved by `npm run charts`, so home page visits use no RapidAPI requests.
import { updated, trending, newReleases, topAlbums, topSongs, trendingSongs, streamedAlbums, tours, dcShows } from "./charts.json";
import CountUp from "./CountUp";
import AddButton from "./AddButton";
import ForYou from "./ForYou";
import Mix from "./Mix";
import { makeMix, songByPreview } from "./songPool";
import MusicVideos from "./MusicVideos";
import NowPlaying from "./NowPlaying";
import OnTour from "./OnTour";
import PlayMark from "./PlayMark";
import { usePlaylists } from "./playlistStore";
import TopAlbums from "./TopAlbums";
import TopSongs from "./TopSongs";
import TopVideos from "./TopVideos";
import usePreview from "./usePreview";
import useVisible from "./useVisible";

const updatedLabel = new Date(updated).toLocaleDateString("en-US", { month: "short", day: "numeric" });

const knownAlbums = new Map([...trending, ...newReleases, ...topAlbums].map((album) => [album.albumId, album]));

// Passing an album's details along saves the album page a request.
const AlbumLink = ({ albumId, children, ...props }) => (
  <Link to={`/album?id=${albumId}`} state={knownAlbums.get(albumId)} {...props}>
    {children}
  </Link>
);

export default function HomePage() {
  // The last album stays underneath while the next one slides over it.
  const [{ current, last }, setSlide] = useState({ current: 0, last: 0 });
  const show = (index) => setSlide((slide) => ({ current: index, last: slide.current }));
  const album = trending[current];

  // Set once, so the songs don't reshuffle as they are saved.
  const { playlists } = usePlaylists();
  const [songs] = useState(() => makeMix(playlists));
  const [mixAt, setMixAt] = useState(0);
  // These have the same buttons as the bar at the bottom, so it only shows when they're out of sight.
  const [mixRef, isMixVisible] = useVisible();
  const [hearRef, isHearVisible] = useVisible();
  const preview = usePreview("home", (url) => {
    if (url === songs[mixAt].preview) playMix((mixAt + 1) % songs.length); // The mix plays on by itself
  });
  const playMix = (index) => {
    setMixAt(index);
    preview.toggle(songs[index].preview);
  };
  const playing = songByPreview.get(preview.url);
  const heroSong = songByPreview.get(album.song?.apple?.preview);
  const isHeroPlaying = !!heroSong && playing === heroSong;
  const isInMix = preview.url === songs[mixAt].preview;
  const isBarShown = !!playing && !(isMixVisible && isInMix) && !(isHearVisible && isHeroPlaying);

  // Show each trending album for 10 seconds, or as long as its song plays, and fetch the next
  // cover halfway through.
  useEffect(() => {
    if (isHeroPlaying) return;
    const next = (current + 1) % trending.length;
    const preload = setTimeout(() => {
      new Image().src = heroCover(trending[next].image);
    }, 5000);
    const advance = setTimeout(() => show(next), 10000);
    return () => {
      clearTimeout(preload);
      clearTimeout(advance);
    };
  }, [current, isHeroPlaying]);

  const stopMusic = () => preview.url && preview.toggle(preview.url);

  return (
    <div className="ap hp is-discover">
      <main>
        <div className="ap-main hp-hero">
          <div className="ap-info">
            <div key={album.albumId} className="hp-current">
              <p className="ap-kind">Trending #{current + 1}</p>
              <h1 className={`ap-title ${album.name.length > 45 ? "is-long" : album.name.length > 20 ? "is-medium" : ""}`}>
                {album.name}
              </h1>
              <p className="ap-kind">
                {album.artistId ? (
                  <Link className="txtx1" to={`/artistinfo?id=${album.artistId}`}>{album.artist}</Link>
                ) : (
                  <span className="txtx1 is-plain">{album.artist}</span>
                )}
              </p>
              <div className="hp-count">
                <h2>Total streams:</h2>
                <CountUp value={album.streams} />
                <p>updated {updatedLabel}</p>
              </div>
              <div className="ap-links">
                <AlbumLink albumId={album.albumId}>
                  <span>see the streams</span>
                  <Arrow />
                </AlbumLink>
                <img className="hp-spotify" src={sp} alt="Spotify" />
              </div>
            </div>

            <section className="hp-next">
              <div key={current} className="hp-progress" style={isHeroPlaying ? { animation: "none" } : undefined} />
              <h2>Up next:</h2>
              <ol>
                {[1, 2, 3, 4, 5].map((step) => {
                  const index = (current + step) % trending.length;
                  const item = trending[index];
                  return (
                    <li key={item.albumId}>
                      <button type="button" onClick={() => show(index)}>
                        <img src={item.image} alt="" width="60" height="60" />
                        <span>
                          <span className="hp-name"><span className="line">{item.name}</span></span>
                          <span className="hp-by">{item.artist}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>

          <div className="ap-cover">
            <AlbumLink albumId={album.albumId} className="hp-slides">
              <img src={heroCover(trending[last].image)} alt="" />
              <img
                key={album.albumId}
                className="hp-slide"
                src={heroCover(album.image)}
                alt={`${album.name} by ${album.artist}`}
                fetchpriority="high"
              />
            </AlbumLink>
            {heroSong && (
              <div key={heroSong.id} ref={hearRef} className="hp-hear">
                <button type="button" onClick={() => preview.toggle(heroSong.preview)}>
                  <PlayMark isPlaying={isHeroPlaying} />
                  <span>{heroSong.name}</span>
                </button>
                <AddButton song={heroSong} className="hp-icon" />
              </div>
            )}
          </div>
        </div>

        <AlbumRow title="New releases" albums={newReleases} />
        <ForYou />
        <OnTour tours={tours} local={dcShows} />
        <Mix songs={songs} current={mixAt} preview={preview} onPlay={playMix} sectionRef={mixRef} />

        <TopSongs title="Trending songs:" songs={trendingSongs} knownAlbums={knownAlbums} preview={preview} />
        <MusicVideos onOpen={stopMusic} />
        <TopVideos onOpen={stopMusic} />

        <AlbumRow title="Popular albums" albums={topAlbums} />
        <TopSongs title="Most streamed songs:" songs={topSongs} knownAlbums={knownAlbums} preview={preview} />
        <TopAlbums albums={streamedAlbums.slice(0, 20)} />
      </main>

      <footer className="ap-footer">
        30-second previews from Apple Music. <br />
        © 2025 Mufugi LLC. All rights reserved.
      </footer>
      {isBarShown && <NowPlaying song={playing} preview={preview} onNext={() => playMix((mixAt + 1) % songs.length)} />}
      <MenuBar />
    </div>
  );
}
