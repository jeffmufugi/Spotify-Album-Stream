import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AddButton from "./AddButton";
import AlbumLink from "./AlbumLink";
import { bigCover, getJson } from "./api";
import ArtistLinks from "./ArtistLinks";
import browserStore from "./browserStore";
import PlayMark from "./PlayMark";
import PreviewButton from "./PreviewButton";
import { RateSong } from "./RateLine";
import { introduce } from "./recentPlays";
import Ruler from "./Ruler";
import { toSong } from "./songPool";
import useFollow from "./useFollow";
import { FIRST_YEAR, LAST_YEAR, isYear, pace, storyYear, yearLine } from "./yearWords";
import useNear from "./useNear";
import "./Then.css";

const chosen = browserStore("yourYear", null, isYear); // Never leaves this browser
const decadeAt = (index) => ((FIRST_YEAR + index) % 10 === 0 ? String(FIRST_YEAR + index) : null);
const pageOf = ({ name, artist, artistId }) => ({ song: name, artist, artistId });

const fetchYears = async () => {
  const { updated, years } = await getJson("/years.json");
  const all = Object.values(years).flatMap(({ songs }) => songs).map(toSong).filter(({ preview }) => preview);
  introduce(all);
  return { years, all, day: new Date(`${updated}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) };
};

// The songs of the year the visitor turned 17, in the order the world plays them now, with where each one was back then.
// People hold on to the music of their teens more than any other: https://www.jyu.fi/en/news/global-study-shows-why-the-songs-from-our-teens-leave-a-lasting-mark-on-us
export default function YourYear({ preview }) {
  const own = chosen.use();
  const [story] = useState(() => storyYear());
  const year = own ?? story;
  const [ref, isNear] = useNear("years");
  const { data } = useQuery({ queryKey: ["years"], queryFn: fetchYears, enabled: isNear, staleTime: Infinity });
  const found = data?.years[year];
  const songs = found?.songs ?? [];
  const [top, ...others] = songs;
  const player = preview.from(songs.map(toSong).filter((song) => song.preview));
  const isPlaying = !!top?.apple && preview.url === top.apple.preview;
  // Another year's first song takes over from one of these, whichever year that's from
  const isOfYear = songs.some(({ apple }) => apple?.preview && apple.preview === preview.url);
  useFollow({ song: top?.apple && !isOfYear ? toSong(top) : null, songs: data?.all ?? [], preview: { ...preview, from: () => player } });

  return (
    <section ref={ref} className="hp-section ap-tracks hp-songs th">
      <div className="th-ask">
        <h2 className="tour-title" data-nav="Your year">What was playing when you were 17?</h2>
        <div className="th-pick">
          <p className="th-year">The year you turned 17 <strong>{year}</strong></p>
          <Ruler count={LAST_YEAR - FIRST_YEAR + 1} index={year - FIRST_YEAR} onPick={(index) => chosen.set(FIRST_YEAR + index)} name="The year you turned 17" label={(index) => String(FIRST_YEAR + index)} numberAt={decadeAt} />
        </div>
      </div>
      {top && (
        <div className="th-body">
          <div className="th-lead">
            <AlbumLink find={pageOf(top)} className="th-cover" aria-label={`${top.name}: see the album`}>{() => <img src={bigCover(top.image)} alt="" loading="lazy" />}</AlbumLink>
            <div className="th-text">
              <p className="ap-kind">Still played from {year}</p>
              <p className="th-name">{top.name}</p>
              <p><ArtistLinks name={top.artist} id={top.artistId} /></p>
              <p className="th-count">{top.daily.toLocaleString("en-US")}</p>
              <p className="th-note">streams on {data.day}, about {pace(top.daily)}</p>
              <p className="th-line">{yearLine(year, found)}</p>
              <div className="ap-links">
                {top.apple && (
                  <button type="button" className="is-main" onClick={() => player.toggle(top.apple.preview)}>
                    <PlayMark isPlaying={isPlaying} /> <span>{isPlaying ? "pause" : `play ${year}`}</span>
                  </button>
                )}
                <AddButton song={toSong(top)} label="library" />
              </div>
              <RateSong key={top.id} song={top} hasStars />
            </div>
          </div>
          <div>
            <p className="th-head"><span>Still played today</span><span>Back then</span></p>
            <ol className="is-single">
              {others.map((song, index) => (
                <li key={song.id} className="ap-track">
                  {song.apple ? <PreviewButton number={String(index + 2).padStart(2, "0")} name={song.name} url={song.apple.preview} preview={player} /> : <span className="ap-number">{String(index + 2).padStart(2, "0")}</span>}
                  <div className="ap-row">
                    <img src={song.image} alt="" width="40" height="40" loading="lazy" decoding="async" />
                    <span className="ap-name">
                      <AlbumLink find={pageOf(song)} className="ap-open line">{(message) => message ?? song.name}</AlbumLink>
                      <ArtistLinks name={song.artist} id={song.artistId} />
                    </span>
                    <span className="th-then">No. {song.place}</span>
                  </div>
                  <AddButton song={toSong(song)} className="hp-icon" />
                </li>
              ))}
            </ol>
            <p className="th-from">From Billboard&apos;s hundred biggest US songs of {year}. Spotify streams on {data.day} by way of Kworb, which doesn&apos;t count every artist.</p>
          </div>
        </div>
      )}
    </section>
  );
}
