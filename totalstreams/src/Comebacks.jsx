import AddButton from "./AddButton";
import AlbumLink from "./AlbumLink";
import { bigCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import { comebacks } from "./charts.json";
import PlayMark from "./PlayMark";
import PreviewButton from "./PreviewButton";
import { toSong } from "./songPool";
import { comebackLine } from "./yearWords";
import "./Then.css";

const FEWEST = 3;
const PLACES = { "in the US": "US", "in the UK": "UK", worldwide: "Global" };
const pageOf = ({ name, artist, artistId }) => ({ song: name, artist, artistId });

// Hits from years ago that only just reached Spotify's daily charts, found every day (see scripts/comebacks.mjs).
export default function Comebacks({ preview }) {
  if (!(comebacks?.length >= FEWEST)) return null;
  // The one most people are playing among the newest leads.
  const lead = comebacks.slice(0, FEWEST).reduce((most, song) => (song.day > most.day ? song : most));
  const others = comebacks.filter((song) => song !== lead);
  const player = preview.from([lead, ...others].map(toSong).filter((song) => song.preview));
  const isPlaying = !!lead.apple && preview.url === lead.apple.preview;
  return (
    <section className="hp-section ap-tracks hp-songs th is-turned">
      <h2 className="tour-title" data-nav="Comebacks">Old songs, new to the charts</h2>
      <div className="th-body">
        <div className="th-lead">
          <AlbumLink find={pageOf(lead)} className="th-cover" aria-label={`${lead.name}: see the album`}>{() => <img src={bigCover(lead.image)} alt="" loading="lazy" />}</AlbumLink>
          <div className="th-text">
            <p className="ap-kind">A hit in {lead.year}</p>
            <p className="th-name">{lead.name}</p>
            <p><ArtistLinks name={lead.artist} id={lead.artistId} /></p>
            <p className="th-count">{lead.day.toLocaleString("en-US")}</p>
            <p className="th-note">streams {lead.where} on {new Date(`${lead.date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</p>
            <p className="th-line">{comebackLine(lead)}</p>
            <div className="ap-links">
              {lead.apple?.preview && (
                <button type="button" className="is-main" onClick={() => player.toggle(lead.apple.preview)}>
                  <PlayMark isPlaying={isPlaying} /> <span>{isPlaying ? "pause" : "play it"}</span>
                </button>
              )}
              <AddButton song={toSong(lead)} label />
            </div>
          </div>
        </div>
        <div>
          <p className="th-head"><span>Also back</span><span>On the chart</span></p>
          <ol className="is-single">
            {others.map((song, index) => (
              <li key={song.id} className="ap-track">
                {song.apple?.preview ? <PreviewButton number={String(index + 2).padStart(2, "0")} name={song.name} url={song.apple.preview} preview={player} /> : <span className="ap-number">{String(index + 2).padStart(2, "0")}</span>}
                <div className="ap-row">
                  <img src={song.image} alt="" width="40" height="40" loading="lazy" decoding="async" />
                  <span className="ap-name">
                    <AlbumLink find={pageOf(song)} className="ap-open line">{(message) => message ?? song.name}</AlbumLink>
                    <span className="th-by">{song.year} · <ArtistLinks name={song.artist} id={song.artistId} /></span>
                  </span>
                  <span className="th-then">{song.days === 1 ? "first day" : `${song.days} days`} <span>{PLACES[song.where]}</span></span>
                </div>
                <AddButton song={toSong(song)} className="hp-icon" />
              </li>
            ))}
          </ol>
          <p className="th-from">Days each song has ever been in Spotify&apos;s daily top 200, as Kworb counts them.</p>
        </div>
      </div>
    </section>
  );
}
