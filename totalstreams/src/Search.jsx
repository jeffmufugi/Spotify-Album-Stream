import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import MenuBar from "./Menu";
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
  const [filter, setFilter] = useState("artists");
  const [search, setSearch] = useState("");
  const [found, setFound] = useState(null); // { query, artists, albums } of the last answer
  const [error, setError] = useState("");
  const query = search.trim().toLowerCase();

  // Search once typing pauses, and drop answers to older searches.
  // Each search uses one of the monthly RapidAPI requests.
  useEffect(() => {
    setError("");
    if (query.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!response.ok) throw new Error(`Search answered ${response.status}`);
        const data = await response.json();
        setFound({
          query,
          artists: (data.artists?.items ?? []).map((item) => ({
            id: item.data.uri.split(":").pop(),
            name: item.data.profile.name,
            image: item.data.visuals?.avatarImage?.sources?.[0]?.url,
          })),
          albums: (data.albums?.items ?? []).map((item) => ({
            id: item.data.uri.split(":").pop(),
            name: item.data.name,
            artist: item.data.artists?.items?.[0]?.profile.name,
            year: item.data.date?.year,
            image: item.data.coverArt?.sources?.[0]?.url,
          })),
        });
      } catch {
        if (!controller.signal.aborted) setError("Search isn't working right now. Please try again later.");
      }
    }, 900);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const results = query && !error && found?.query === query ? found[filter] : null;
  const message = query.length < 2 ? "Keep typing…" : error || (!results ? "Searching…" : results.length === 0 ? `No ${filter} found.` : "");

  return (
    <div className="ap hp sp">
      <main>
        <h1 className="ap-kind">Search</h1>
        <input
          className="ap-title sp-input"
          type="search"
          aria-label="Search artists and albums"
          placeholder="Artist or album"
          maxLength={100}
          autoFocus
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <div className="ap-links">
          {["artists", "albums"].map((option) => (
            <button key={option} type="button" aria-pressed={filter === option} onClick={() => setFilter(option)}>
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
          <div className="hp-grid">
            {!query &&
              trending.map((album) => <AlbumCard key={album.albumId} album={{ ...album, id: album.albumId }} />)}
            {results?.map((result) =>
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
