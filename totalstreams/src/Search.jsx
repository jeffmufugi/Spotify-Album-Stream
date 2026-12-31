import { useEffect, useRef, useState } from "react";
import { Link, useNavigationType, useSearchParams } from "react-router-dom";
import ArtistLinks from "./ArtistLinks";
import MenuBar from "./Menu";
import SongResults from "./SongResults";
import useSearch from "./useSearch";
import { rotate, useTurn } from "./rotation";
import { trending } from "./charts.json";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
import "./Search.css";

const KINDS = ["artists", "albums", "songs"];
const PAUSE = 300; // After typing, before the address changes. Browsers limit how often it can.
const readAddress = (params) => ({
  q: params.get("q")?.slice(0, 100) ?? "",
  kind: KINDS.find((kind) => kind === params.get("kind")) ?? null,
});

const Card = ({ to, state, image, name, by }) => (
  <div className="hp-card">
    {image ? <img src={image} alt="" width="300" height="300" /> : <span className="sp-blank" />}
    <Link to={to} state={state} className="hp-name ap-open"><span className="line">{name}</span></Link>
    {by && <span className="hp-by">{by}</span>}
  </div>
);

const AlbumCard = ({ album }) => (
  <Card
    to={`/album?id=${album.id}`}
    state={album}
    image={album.image}
    name={album.name}
    by={
      <>
        <ArtistLinks name={album.artist} id={album.artistId} />
        {album.artist && album.year && " · "}
        {album.year}
      </>
    }
  />
);

export default function SearchPage() {
  usePageTitle("Search");
  const turn = useTurn();
  const [params, setParams] = useSearchParams(); // Artist names can lead here with a search
  const address = params.toString();
  const type = useNavigationType();
  const [chosen, setChosen] = useState(readAddress(params).kind);
  const [search, setSearch] = useState(readAddress(params).q);
  const { query, found, error } = useSearch(search);

  // The address keeps the search, so going back to it shows the same results.
  const written = useRef(address);
  useEffect(() => {
    const next = new URLSearchParams();
    if (search.trim()) next.set("q", search.trim());
    if (chosen) next.set("kind", chosen);
    if (next.toString() === written.current) return;
    const timer = setTimeout(() => {
      if (window.location.pathname !== "/search") return; // Another page is already opening
      written.current = next.toString();
      setParams(next, { replace: true });
    }, PAUSE);
    return () => clearTimeout(timer);
  }, [search, chosen, setParams]);
  // A link or the menu led to another search.
  useEffect(() => {
    if (address === written.current || type === "REPLACE") return; // Its own change, maybe already behind the typing
    written.current = address;
    const { q, kind } = readAddress(new URLSearchParams(address));
    setSearch(q);
    setChosen(kind);
  }, [address, type]);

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
          {KINDS.map((option) => (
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
              rotate(trending, turn).map((album) => <AlbumCard key={album.albumId} album={{ ...album, id: album.albumId }} />)}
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
