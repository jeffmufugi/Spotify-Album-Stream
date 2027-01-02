import { useState } from "react";
import { Link } from "react-router-dom";
import { bigCover, largeCover } from "./api";
import { beatsTogether } from "./albumSales";
import ArtistLinks from "./ArtistLinks";
import { albumSales } from "./charts.json";
import PlayMark from "./PlayMark";
import RateLine from "./RateLine";
import SaveButton from "./SaveButton";
import { toSong } from "./songPool";
import { bestWall } from "./wall";
import "./BigWeeks.css";

const units = albumSales.map((album) => album.units);
const wide = bestWall(units, 1.6, 1.95);
const tall = bestWall(units, 0.74, 0.92); // For phones
const percent = (value) => `${value.toFixed(3)}%`;
const placeOf = (index) =>
  Object.fromEntries([["w", wide], ["t", tall]].flatMap(([name, { tiles }]) => Object.entries(tiles[index]).map(([side, value]) => [`--${name}-${side}`, percent(value)])));
const withoutEdition = (name) => name.replace(/\s*\([^)]*(deluxe|edition)[^)]*\)$/i, "");
const songs = albumSales.map(({ song }) => song && toSong(song)).filter((song) => song?.preview);

// The past year's No. 1 albums by what they sold in their first week there, as one wall of covers, each as big as what it sold. A tap brings one
// forward and plays it, and another tap pauses it.
export default function BigWeeks({ preview }) {
  const [picked, setPicked] = useState(0);
  const player = preview.from(songs);
  const album = albumSales[picked];
  const beaten = beatsTogether(album, albumSales);
  const urlOf = ({ song }) => song?.apple?.preview;
  const isPlaying = ({ song }) => !!song?.apple?.preview && preview.url === song.apple.preview;
  const pick = (index) => {
    const next = albumSales[index];
    setPicked(index);
    // One that's already on from elsewhere only comes forward
    if (urlOf(next) && (index === picked || !isPlaying(next))) player.toggle(urlOf(next));
  };
  return (
    <section className="hp-section bw">
      <div className="bw-top">
        <h2 className="tour-title" data-nav="Biggest No. 1s">The year&apos;s biggest No. 1s</h2>
        <p className="bw-small">Each cover is as big as what it sold.</p>
      </div>
      <div className="bw-body">
        <div key={album.albumId} className="bw-one" aria-live="polite">
          <p className="bw-count">{album.units.toLocaleString("en-US")}</p>
          <p className="bw-weeks">in a week. {album.weeks} week{album.weeks === 1 ? "" : "s"} at No. 1.</p>
          {beaten && <p className="bw-more">More than {beaten.map(({ name }) => `“${withoutEdition(name)}”`).join(" and ")} put together.</p>}
          <div className="bw-about">
            <p className="bw-name"><Link to={`/album?id=${album.albumId}`} className="line">{withoutEdition(album.name)}</Link></p>
            <p><ArtistLinks name={album.artist} id={album.artistId} /></p>
            <RateLine key={album.albumId} album={album} />
            <div className="ap-links">
              {urlOf(album) && (
                <button type="button" className="is-main" onClick={() => player.toggle(urlOf(album))}>
                  <PlayMark isPlaying={isPlaying(album)} /> <span>{isPlaying(album) ? "pause" : "play"}</span>
                </button>
              )}
              <SaveButton kind="album" item={album} look="pill" />
            </div>
          </div>
        </div>
        <div className="bw-wall" style={{ "--wide": wide.aspect, "--tall": tall.aspect }}>
          {albumSales.map((one, index) => (
            <button
              key={one.albumId}
              type="button"
              className="bw-tile"
              style={{ ...placeOf(index), "--wait": `${index * 35}ms` }}
              aria-pressed={index === picked}
              aria-label={`${one.name} by ${one.artist}: ${one.units.toLocaleString("en-US")} in a week. ${isPlaying(one) ? "Pause" : "Play"}`}
              onClick={() => pick(index)}
            >
              <img src={index < 5 ? bigCover(one.image) : largeCover(one.image)} alt="" loading="lazy" decoding="async" />
              {isPlaying(one) && <span className="bw-on" aria-hidden="true"><PlayMark isPlaying /></span>}
            </button>
          ))}
        </div>
      </div>
      <p className="bw-small bw-from">Each album&apos;s first week at No. 1 in the US, sales and streams counted together. From Billboard, by way of Wikipedia.</p>
    </section>
  );
}
