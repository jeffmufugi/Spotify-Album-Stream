import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BILLION, fetchArtist } from "./artist";
import { tinyPhoto } from "./api";
import useArtColors from "./useArtColors";
import Arrow from "./Arrow";
import ArtistSongs from "./ArtistSongs";
import FlipNumber from "./FlipNumber";
import ListenBubble from "./ListenBubble";
import MenuBar from "./Menu";
import usePreview from "./usePreview";
import VersusPicker from "./VersusPicker";
import "./AlbumPage.css";
import "./Home.css";
import "./Search.css";
import "./Versus.css";

const useArtist = (id) =>
  useQuery({ queryKey: ["artistOverview", id], queryFn: fetchArtist, enabled: !!id });

const sum = (tracks) => tracks.reduce((total, track) => total + track.streams, 0);

// `score` decides who wins a row; higher is better. Rows either artist lacks are left out.
const STATS = [
  { label: "Monthly listeners", score: (artist) => artist.monthlyListeners },
  { label: "Followers", score: (artist) => artist.followers },
  { label: "World rank", score: (artist) => artist.worldRank && -artist.worldRank, text: (artist) => `#${artist.worldRank}` },
  { label: "Top 10 songs combined", score: (artist) => sum(artist.topTracks) },
  { label: "Biggest top song", score: (artist) => artist.topTracks[0]?.streams, note: (artist) => artist.topTracks[0].name.replace(/ [([](feat|ft|with)\b.*/i, "") },
  {
    label: "Top songs over 1 billion",
    score: (artist) => artist.topTracks.filter(({ streams }) => streams >= BILLION).length,
    canBeZero: true,
  },
];

const Value = ({ stat, artist, wins, delay }) => (
  <div className={wins ? "vs-value is-winner" : "vs-value"}>
    <strong>{stat.text ? stat.text(artist) : <FlipNumber value={stat.score(artist)} delay={delay} />}</strong>
    {stat.note && <span>{stat.note(artist)}</span>}
  </div>
);

const Side = ({ id, artist, changeTo }) => (
  <div className="vs-side">
    <Link to={`/artistinfo?id=${id}`}>
      {artist.image ? <img src={artist.image} alt={artist.name} width="640" height="640" /> : <span className="sp-blank" />}
    </Link>
    <Link to={changeTo} className="vs-change"><span className="line">change artist</span></Link>
  </div>
);

const TopCities = ({ artist }) => (
  <section className="vs-cities">
    <h2>Most listeners in:</h2>
    <ol>
      {artist.cities.map((city, index) => (
        <li key={`${city.name} ${city.country}`}>
          <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>
          <span className="ap-name">{city.name}</span>
          <span className="ap-streams">{city.listeners.toLocaleString("en-US")}</span>
        </li>
      ))}
    </ol>
  </section>
);

const ShareButton = ({ title }) => {
  const [label, setLabel] = useState("share this matchup");
  const share = async () => {
    const url = window.location.href;
    try {
      // Phones open their share menu; computers copy the link.
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      setLabel("link copied");
    } catch (error) {
      if (error.name === "AbortError") return; // They closed the share menu
      setLabel("copy the link from the address bar");
    }
    setTimeout(() => setLabel("share this matchup"), 2500);
  };
  return (
    <button type="button" onClick={share}>
      <span aria-live="polite">{label}</span>
      <Arrow />
    </button>
  );
};

const Matchup = ({ a, b, artistA, artistB }) => {
  const title = `${artistA.name} vs ${artistB.name}`;
  const colorsA = useArtColors(tinyPhoto(artistA.image));
  const colorsB = useArtColors(tinyPhoto(artistB.image));
  const preview = usePreview(title);
  const [listening, setListening] = useState(null); // what the bubble is for
  const stopListening = useCallback(() => setListening(null), []);
  useEffect(() => {
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);

  const rows = STATS.filter(({ score, canBeZero }) => [artistA, artistB].every((x) => canBeZero || score(x))).map((stat) => ({
    stat,
    lead: Math.sign(stat.score(artistA) - stat.score(artistB)),
  }));
  const winsA = rows.filter(({ lead }) => lead > 0).length;
  const winsB = rows.filter(({ lead }) => lead < 0).length;
  const verdict =
    winsA === winsB
      ? `Tied, ${winsA} each`
      : `${winsA > winsB ? artistA.name : artistB.name} leads ${Math.max(winsA, winsB)} to ${Math.min(winsA, winsB)}`;

  return (
    <>
      {/* Each artist's side glows in the colors of their photo. */}
      {colorsA && <div className="vs-glow" style={{ "--art-1": colorsA[0], "--art-2": colorsA[1] }} />}
      {colorsB && <div className="vs-glow is-right" style={{ "--art-1": colorsB[0], "--art-2": colorsB[1] }} />}
      <p className="ap-kind">{verdict}</p>
      <h1 className={`ap-title vs-title ${title.length > 34 ? "is-medium" : ""}`}>
        {artistA.name} <span className="txtx1 is-plain">vs</span> {artistB.name}
      </h1>

      <div className="vs-board">
        <Side id={a} artist={artistA} changeTo={`/vs?b=${b}`} />
        <dl className="vs-stats">
          {rows.map(({ stat, lead }, index) => (
            <div key={stat.label} className="vs-row">
              <dt>{stat.label}</dt>
              <dd><Value stat={stat} artist={artistA} wins={lead > 0} delay={index * 90} /></dd>
              <dd><Value stat={stat} artist={artistB} wins={lead < 0} delay={index * 90} /></dd>
            </div>
          ))}
        </dl>
        <Side id={b} artist={artistB} changeTo={`/vs?a=${a}`} />
      </div>

      <div className="ap-links">
        <ShareButton title={title} />
        <Link to="/vs">
          <span>new matchup</span>
          <Arrow />
        </Link>
      </div>

      <div className="hp-section vs-songs">
        {[[artistA, colorsA], [artistB, colorsB]].map(([artist, colors], index) => (
          <ArtistSongs
            key={index}
            title={`${artist.name}'s top songs:`}
            artist={artist.name}
            artistId={index === 0 ? a : b}
            tracks={artist.topTracks.slice(0, 5)}
            preview={preview}
            onListen={(song) => setListening({ ...song, colors })}
          />
        ))}
        <p className="vs-hint">30-second previews from Apple Music</p>
      </div>
      {artistA.cities.length > 0 && artistB.cities.length > 0 && (
        <div className="hp-section vs-songs">
          <TopCities artist={artistA} />
          <TopCities artist={artistB} />
        </div>
      )}
      {listening && <ListenBubble {...listening} onClose={stopListening} />}
    </>
  );
};

export default function VersusPage() {
  const params = new URLSearchParams(useLocation().search);
  const a = params.get("a");
  const b = params.get("b") === a ? null : params.get("b");
  const first = useArtist(a);
  const second = useArtist(b);

  let content;
  if (!a || !b) {
    const taken = a ?? b;
    const other = (a ? first : second).data?.name;
    content = (
      <VersusPicker
        key={`${a} ${b}`}
        taken={taken}
        title={taken ? `${other ?? "…"} vs who?` : "Versus: pick the first artist"}
        linkFor={(id) => (a ? `/vs?a=${a}&b=${id}` : b ? `/vs?a=${id}&b=${b}` : `/vs?a=${id}`)}
      />
    );
  } else if (first.error || second.error) {
    content = (
      <p className="ap-message" role="alert">
        Couldn&apos;t load this matchup. Please try again later.
        <Link to="/vs">Pick another one</Link>
      </p>
    );
  } else if (!first.data || !second.data) {
    content = <p className="ap-message" role="status">Loading…</p>;
  } else {
    content = <Matchup key={`${a} ${b}`} a={a} b={b} artistA={first.data} artistB={second.data} />;
  }

  return (
    <div className="ap hp vs">
      <main>{content}</main>
      <footer className="ap-footer">
        Thank you for visiting. <br />
        © 2025 Mufugi LLC. All rights reserved.
      </footer>
      <MenuBar />
    </div>
  );
}
