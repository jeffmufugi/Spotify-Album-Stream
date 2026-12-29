import { useState } from "react";
import { Link } from "react-router-dom";
import MenuBar from "./Menu";
import SongResults from "./SongResults";
import useSearch from "./useSearch";
import { trending } from "./charts.json";
import "./AlbumPage.css";
import "./Home.css";
import "./Search.css";

const Card = ({ to, state, image, name, by }) => (
  <Link to={to} state={state} className="hp-card">
    {image ? <img src={image} alt="" width="300" height="300" /> : <span className="sp-blank" />}
    <span className="hp-name">{name}</span>
    {by && <span className="hp-by">{by}</span>}
  </Link>
);

const AlbumCard = ({ album }) => (
  <Card
    to={`/album?id=${album.id}`}
    state={album}
    image={album.image}
    name={album.name}
    by={[album.artist, album.year].filter(Boolean).join(" · ")}
  />
);

export default function SearchPage() {
  const [chosen, setChosen] = useState(null);
  const [search, setSearch] = useState("");
  const { query, found, error } = useSearch(search);

  // Shows the kind of the closest match until they choose one.
  const filter = chosen ?? found?.best ?? "artists";
  const results = found?.[filter];
  const message = query.length < 2 ? "Keep typing…" : error || (!results ? "Searching…" : results.length === 0 ? `No ${filter} found.` : "");

  return (
    <div className="ap hp sp">
      <main>
        <h1 className="ap-kind">Search</h1>
        <input
          className="ap-title sp-input"
          type="search"
          aria-label="Search artists, albums and songs"
          placeholder="Song or artist"
          maxLength={100}
          autoFocus
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <div className="ap-links">
          {["artists", "albums", "songs"].map((option) => (
            <button key={option} type="button" aria-pressed={filter === option} onClick={() => setChosen(option)}>
              {option}
            </button>
          ))}
        </div>

        <section className="hp-section">
          <h2>{query ? "Results:" : "Trending now:"}</h2>
          {query && message && (
            <p className="sp-message" role="status">
              {message}
            </p>
          )}
          {filter === "songs" && results?.length > 0 && <SongResults key={query} songs={results} />}
          <div className="hp-grid">
            {!query &&
              trending.map((album) => <AlbumCard key={album.albumId} album={{ ...album, id: album.albumId }} />)}
            {filter !== "songs" && results?.map((result) =>
              filter === "albums" ? (
                <AlbumCard key={result.id} album={result} />
              ) : (
                <Card key={result.id} to={`/artistinfo?id=${result.id}`} image={result.image} name={result.name} />
              )
            )}
          </div>
        </section>
      </main>
      <MenuBar />
    </div>
  );
}
