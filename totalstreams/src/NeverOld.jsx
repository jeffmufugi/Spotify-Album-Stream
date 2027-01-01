import { useMemo, useState } from "react";
import AddButton from "./AddButton";
import AlbumLink from "./AlbumLink";
import { tinyCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import { trendingSongs } from "./charts.json";
import { beatenBy, hitsOf, leadsFrom, openingHit, sayHit } from "./hits";
import { RateSong } from "./RateLine";
import ShareHit from "./ShareHit";
import { shortName } from "./songNames";
import { toSong } from "./songPool";
import ThenNow from "./ThenNow";
import useNear from "./useNear";
import useYears from "./useYears";
import { pace } from "./yearWords";
import "./NeverOld.css";

const pageOf = ({ name, artist, artistId }) => ({ song: name, artist, artistId });
const withoutGuests = (artist) => artist.replace(/ feat\. .*$/, "");

// Old hits that outlived bigger ones. One at a time, with what's surprising about it, its cover trading sizes
// with the hit it traded places with, and two others it leads to. Once the music is on, it changes along.
export default function NeverOld({ daily, preview }) {
  const [near, isNear] = useNear("hits");
  const data = useYears(isNear);
  const all = useMemo(() => data && hitsOf(data.years), [data]);
  const [picked, setPicked] = useState(null);
  const [seen, setSeen] = useState(() => new Set());
  const hit = picked ?? (all && openingHit(all));
  if (!hit) return <section ref={near} className="hp-section no is-empty" aria-busy="true"><h2 className="tour-title" data-nav="Never got old">These never got old</h2></section>;

  const current = trendingSongs.flatMap((song) => (daily[song.id]?.updated === data.updated ? [{ ...song, daily: daily[song.id].streams }] : []));
  const beaten = beatenBy(hit, all, current);
  const [then, now] = sayHit(hit);
  const leads = leadsFrom(hit, all, seen);
  const isPlaying = !!hit.apple && preview.url === hit.apple.preview;
  const playerOf = (first) => preview.from([first, ...leads.filter(({ id }) => id !== first.id)].map(toSong).filter((song) => song.preview));
  const go = (next) => {
    if (next.id === hit.id) return;
    setSeen(new Set([...seen, hit.id]));
    setPicked(next);
    if (isPlaying && next.apple) playerOf(next).toggle(next.apple.preview);
  };

  return (
    <section ref={near} className="hp-section no">
      <div className="no-top">
        <h2 className="tour-title" data-nav="Never got old">These never got old</h2>
        <p className="no-small">The bigger the cover, the bigger the hit.</p>
      </div>
      <div className="no-body">
        <p key={`say ${hit.id}`} className="no-say" aria-live="polite"><span>{then}</span> <strong>{now.replace("No. ", "No.\u00a0")}</strong></p>
        <ThenNow key={`covers ${hit.id}`} hit={hit} preview={preview} playerOf={playerOf} />
        <div key={hit.id} className="no-song">
          <p className="no-name"><AlbumLink find={pageOf(hit)}>{(message) => <span className="line">{message ?? hit.name}</span>}</AlbumLink></p>
          <p><ArtistLinks name={hit.artist} id={hit.artistId} /></p>
          <p className="no-proof">
            Played <b>{hit.daily.toLocaleString("en-US")}</b> times on {data.day}.{" "}
            {!beaten ? `That's about ${pace(hit.daily)}.` : beaten.isBar ? `That's more than “${beaten.name}”, the biggest song of ${beaten.year}.` : `That's more than “${shortName(beaten.name)}” by ${withoutGuests(beaten.artist)}, a song on today's chart.`}
          </p>
          <RateSong song={hit} />
          <div className="no-do">
            <AddButton song={toSong(hit)} label="library" />
            <ShareHit hit={hit} text={`${hit.name}: ${then} ${now}`} day={data.day} songs={data.years[hit.year].songs} />
          </div>
        </div>
      </div>
      <div className="no-next">
        {leads.map((lead, index) => (
          <button key={lead.id} type="button" onClick={() => go(lead)}>
            <img src={tinyCover(lead.image)} alt="" width="56" height="56" />
            <span>
              <span className="no-small">{index > 0 ? (lead.year === hit.year ? `Also from ${hit.year}` : "From around then") : "Another one like it"}</span>
              <span className="no-lead">{lead.name}</span>
              <span className="no-small">{withoutGuests(lead.artist)} · No. {lead.place} in {lead.year}</span>
            </span>
            <span className="no-arrow" aria-hidden="true">→</span>
          </button>
        ))}
      </div>
      <p className="no-small no-from">From Billboard&apos;s hundred biggest US songs of each year. Spotify streams on {data.day} by way of Kworb, which doesn&apos;t count every artist.</p>
    </section>
  );
}
