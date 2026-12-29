import MenuBar from "./Menu";
import sp from "./assets/sp.png";
import vd from "./assets/video/streamshome.mp4";
import poster from "./assets/video/poster.jpg";
import LazyVideo from "./LazyVideo";
import { heroCover } from "./api";
//up for first header bottom for floating albums
import ah from "./assets/albimgs/ah.jpg";
import bb from "./assets/albimgs/bb.jpg";
import or from "./assets/albimgs/or.jpg";
import sb1 from "./assets/albimgs/sb1.webp";
import es from "./assets/albimgs/es.webp";
import xx from "./assets/albimgs/xx.jpg";
import ts from "./assets/albimgs/ts.jpg";
import tsc from "./assets/albimgs/tsc.jpg";
import bbb from "./assets/albimgs/bbb.jpg";
import jb from "./assets/albimgs/jb.jpg";
import kl from "./assets/albimgs/kl.jpg";
import tent from "./assets/albimgs/tent.jpg";
import fl from "./assets/albimgs/fl.jpg";
import dr from "./assets/albimgs/dr.jpg";
import ad from "./assets/albimgs/ad.jpg";
import trv from "./assets/albimgs/trv.webp";
import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import AlbumRow from "./AlbumRow";
import Arrow from "./Arrow";
import "./AlbumPage.css";
import "./Home.css";
// Chart data saved by `npm run charts`, so home page visits use no RapidAPI requests.
import { updated, trending, newReleases, topAlbums, topSongs } from "./charts.json";
import CountUp from "./CountUp";

const floatingCovers = [
  { image: ah, left: "-1.9%", top: "17.8%", width: "15.6%" },
  { image: bb, left: "16.9%", top: "2.2%", width: "22.1%" },
  { image: or, left: "56.2%", top: "6.7%", width: "16.9%" },
  { image: sb1, left: "85.5%", top: "3.3%", width: "26.0%" },

  { image: es, left: "6.4%", top: "37.8%", width: "20.8%" },
  { image: xx, left: "42.7%", top: "15.6%", width: "13.0%" },
  { image: ts, left: "47.1%", top: "61.1%", width: "11.7%" },
  { image: tsc, left: "74.0%", top: "31.1%", width: "11.7%" },

  { image: bbb, left: "10.1%", top: "62.2%", width: "14.3%" },
  { image: jb, left: "26.9%", top: "80.0%", width: "19.5%" },
  { image: kl, left: "47.7%", top: "95.6%", width: "16.9%" },
  { image: tent, left: "77.8%", top: "80.0%", width: "13.0%" },

  { image: fl, left: "1.0%", top: "73.3%", width: "18.2%" },
  { image: dr, left: "29.2%", top: "62.2%", width: "18.2%" },
  { image: ad, left: "58.7%", top: "106.7%", width: "20.8%" },
  { image: trv, left: "84.9%", top: "62.2%", width: "13.0%" },
];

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

  // Show each trending album for 10 seconds, and fetch the next cover halfway through.
  useEffect(() => {
    const next = (current + 1) % trending.length;
    const preload = setTimeout(() => {
      new Image().src = heroCover(trending[next].image);
    }, 5000);
    const advance = setTimeout(() => show(next), 10000);
    return () => {
      clearTimeout(preload);
      clearTimeout(advance);
    };
  }, [current]);

  return (
    <div className="ap hp">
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
              <div key={current} className="hp-progress" />
              <h2>Up next:</h2>
              <ol>
                {[1, 2, 3].map((step) => {
                  const index = (current + step) % trending.length;
                  const item = trending[index];
                  return (
                    <li key={item.albumId}>
                      <button type="button" onClick={() => show(index)}>
                        <img src={item.image} alt="" width="60" height="60" />
                        <span>
                          <span className="hp-name">{item.name}</span>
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
          </div>
        </div>

        <AlbumRow title="New releases" albums={newReleases} />
        <AlbumRow title="Popular albums" albums={topAlbums} />

        <section className="hp-section ap-tracks hp-songs">
          <h2>Most streamed songs:</h2>
          <ol style={{ "--rows": Math.ceil(topSongs.length / 2) }}>
            {topSongs.map((song, index) => (
              <li key={song.id}>
                <AlbumLink albumId={song.albumId}>
                  <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>
                  <img src={song.image} alt="" width="40" height="40" loading="lazy" decoding="async" />
                  <span className="ap-name">{song.name}</span>
                  <span className="ap-streams">{song.streams.toLocaleString()}</span>
                </AlbumLink>
              </li>
            ))}
          </ol>
        </section>

        <section className="hp-video">
          <LazyVideo src={vd} poster={poster} />
          <p className="hp-slogan">
            access the top music
            <br />
            which brings millions
            <br />
            of people together
          </p>
        </section>

        <section className="ap-main hp-float">
          <div className="ap-info">
            <div>
              <p className="ap-kind">Discover</p>
              <p className="ap-title">View the streams of your favorite albums</p>
            </div>
            <div className="ap-links">
              <Link to="/search">
                <span>search albums</span>
                <Arrow />
              </Link>
            </div>
          </div>
          <div className="ap-cover">
            <div className="hp-covers" aria-hidden="true">
              {["float-up", "float-in"].map((motion) =>
                floatingCovers.map(({ image, ...position }) => (
                  <img key={motion + image} className={motion} src={image} alt="" loading="lazy" decoding="async" style={position} />
                ))
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="ap-footer">
        Thank you for visiting. <br />
        © 2025 Mufugi LLC. All rights reserved.
      </footer>
      <MenuBar />
    </div>
  );
}
