import { useState } from "react";
import { Link } from "react-router-dom";
import useSearch from "./useSearch";
import { rotate, useTurn } from "./rotation";
import { trending } from "./charts.json";

const MATCHUPS = [
  ["Drake", "3TVXtAsR1Inumwj472S9r4", "Kendrick Lamar", "2YZyLoL8N0Wb9xBt1NhZWg"],
  ["Taylor Swift", "06HL4z0CvFAxyc27GXpf02", "Ariana Grande", "66CXWjxzNUsdJxJ2JdwvnR"],
  ["The Weeknd", "1Xyo4u8uXC1ZmMpatF05PJ", "Bruno Mars", "0du5cEVh5yTK9QJze8zA0C"],
  ["Billie Eilish", "6qqNVTkY8uBg9cP3Jd7DAH", "Olivia Rodrigo", "1McMsnEElThX1knmY4oliG"],
];

const trendingArtists = [
  ...new Map(trending.filter(({ artistId }) => artistId).map(({ artistId, artist }) => [artistId, artist])),
];

// Picks one side of the matchup. `linkFor` gives the address for a chosen artist, and
// `taken` is the artist already on the other side.
export default function VersusPicker({ title, linkFor, taken }) {
  const turn = useTurn();
  const [search, setSearch] = useState("");
  const { query, found, error } = useSearch(search);
  const results = found?.artists.filter(({ id }) => id !== taken);
  const message =
    query.length < 2 ? "Keep typing…" : error || (!results ? "Searching…" : results.length ? "" : "No artists found.");

  return (
    <div className="sp">
      <h1 className="ap-kind">{title}</h1>
      <input
        className="ap-title sp-input"
        type="search"
        aria-label="Search artists"
        placeholder="Artist"
        maxLength={100}
        autoFocus
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      {query ? (
        <section className="hp-section">
          <h2>Results:</h2>
          {message && <p className="sp-message" role="status">{message}</p>}
          <div className="hp-grid">
            {results?.map(({ id, name, image }) => (
              <Link key={id} to={linkFor(id)} className="hp-card">
                {image ? <img src={image} alt="" width="300" height="300" /> : <span className="sp-blank" />}
                <span className="hp-name"><span className="line">{name}</span></span>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <>
          <section className="hp-section">
            <h2>Trending artists:</h2>
            <div className="ap-links">
              {rotate(trendingArtists, turn)
                .filter(([id]) => id !== taken)
                .map(([id, name]) => (
                  <Link key={id} to={linkFor(id)}>{name}</Link>
                ))}
            </div>
          </section>
          {!taken && (
            <section className="hp-section">
              <h2>Or jump into one:</h2>
              <ul className="vs-matchups">
                {rotate(MATCHUPS, turn).map(([nameA, a, nameB, b]) => (
                  <li key={a}>
                    <Link to={`/vs?a=${a}&b=${b}`}>
                      <span className="line">{nameA} <span className="txtx1">vs</span> {nameB}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
