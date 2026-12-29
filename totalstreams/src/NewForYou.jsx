import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { visitBefore } from "./lastVisit";
import Arrow from "./Arrow";
import ArtistLinks from "./ArtistLinks";
import { findReleases, findShows, findVideos, mixFeed } from "./feed";
import ListenBubble from "./ListenBubble";
import Reader, { PlayIcon, VideoLink } from "./Reader";
import SaveShow from "./SaveShow";
import { toShow } from "./savedShows";
import tapSpot from "./tapSpot";
import { showDay } from "./tour";
import useArea from "./useArea";

const MOST_ARTISTS = 12;
const MOST_CHANNELS = 6; // Their videos take the longest to look up
const HOUR = 60 * 60 * 1000;

// Releases, shows and videos from the visitor's artists only, in a row to scroll sideways.
export default function NewForYou({ artists, onOpen }) {
  const { area } = useArea([]);
  const before = visitBefore();
  const [playing, setPlaying] = useState(null);
  const [listening, setListening] = useState(null);
  const stopListening = useCallback(() => setListening(null), []);
  const row = useRef(null);
  const scroll = (direction) => row.current.scrollBy({ left: direction * row.current.clientWidth * 0.8, behavior: "smooth" });

  const known = artists.filter(({ id }) => id).slice(0, MOST_ARTISTS);
  const key = known.map(({ id }) => id).join();
  const options = { staleTime: HOUR, retry: false, enabled: known.length > 0 };
  const releases = useQuery({ queryKey: ["yourReleases", key], queryFn: () => findReleases(known), ...options });
  const videos = useQuery({ queryKey: ["yourVideos", key], queryFn: () => findVideos(known.slice(0, MOST_CHANNELS)), ...options });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the artists
  const shows = useMemo(() => findShows(known, area), [key, area]);

  const isLoading = releases.isLoading || videos.isLoading;
  const items = isLoading ? [] : mixFeed(releases.data ?? [], shows, videos.data ?? []);
  const isNew = ({ kind, at }) => before && kind !== "show" && new Date(at) > before && new Date(at) < Date.now();
  const fresh = items.filter(isNew).length;
  const clips = items.filter(({ kind }) => kind === "video");
  useEffect(() => {
    if (row.current) row.current.scrollLeft = 0;
  }, [key]);

  const listenTo = (item) => (event) => {
    const spot = tapSpot(event);
    if (spot) setListening({ item, spot });
  };
  const play = (video) => {
    onOpen();
    setPlaying(video);
  };

  return (
    <section className="hp-section yo-feed">
      <div className="hp-heading">
        <h2 className="tour-title">New for you</h2>
        <div className="hp-arrows">
          <button type="button" aria-label="Scroll back" onClick={() => scroll(-1)}>←</button>
          <button type="button" aria-label="Scroll forward" onClick={() => scroll(1)}>→</button>
        </div>
      </div>
      <p className="yo-since">
        {fresh > 0 ? `${fresh} new since your last visit` : known.length > 0 && `From ${known.slice(0, 3).map(({ name }) => name).join(", ")}${known.length > 3 ? ` and ${known.length - 3} more` : ""}`}
      </p>
      {!isLoading && items.length === 0 && <p className="yo-empty">Nothing new from your artists right now. Follow a few more in your library below.</p>}
      <ul className="hp-row" ref={row} aria-busy={isLoading}>
        {isLoading &&
          [1, 0.8, 16 / 9, 1, 0.8].map((shape, index) => (
            <li key={index} className="hp-card" style={{ "--shape": shape }}><span className="yo-pic" /></li>
          ))}
        {items.map((item) => {
          if (item.kind === "show") {
            const { by, near, city, venue, url, id, at } = item;
            return (
              <li key={`show-${by.id}`} className="hp-card" style={{ "--shape": 0.8 }}>
                <span className="yo-pic tour-photo">
                  <img src={by.image} alt="" loading="lazy" decoding="async" />
                  <span className="tour-near">{near ? area.name : "On tour"}</span>
                  <time dateTime={at.slice(0, 10)}>{showDay(at)}</time>
                </span>
                <span className="tour-bill">
                  <span>
                    <Link to={`/artistinfo?id=${by.id}`} className="tour-name ap-open"><span className="line">{by.name}</span></Link>
                    <span className="hp-by">{venue}, {city}</span>
                    <a className="tour-tickets" href={url ?? `https://open.spotify.com/concert/${id}`} target="_blank" rel="noreferrer" aria-label={`Tickets for ${by.name} at ${venue}`}>
                      tickets <Arrow />
                    </a>
                  </span>
                  <SaveShow show={toShow(item, { artistId: by.id, artist: by.name, image: by.image })} />
                </span>
              </li>
            );
          }
          const tag = item.kind === "video" ? "Video" : item.type;
          return (
            <li key={item.id} className="hp-card" style={{ "--shape": item.kind === "video" ? 16 / 9 : 1 }}>
              <span className="yo-pic hp-video">
                <img src={item.image} alt="" loading="lazy" decoding="async" />
                <span className={`tour-near ${isNew(item) ? "is-new" : ""}`}>{isNew(item) ? `New ${tag.toLowerCase()}` : tag}</span>
                {item.kind === "video" && <PlayIcon />}
              </span>
              {item.kind === "video" ? (
                <VideoLink video={item} onPlay={play} className="tour-name ap-open"><span className="line">{item.name}</span></VideoLink>
              ) : (
                <a href={item.url} target="_blank" rel="noreferrer" className="tour-name ap-open" aria-haspopup="dialog" onClick={listenTo(item)}>
                  <span className="line">{item.name}</span>
                </a>
              )}
              <span className="hp-by">
                <ArtistLinks name={item.by.name} id={item.by.id} /> · {new Date(item.at) > Date.now() ? "out " : ""}{showDay(item.at)}
              </span>
            </li>
          );
        })}
      </ul>
      {playing && <Reader kind="videos" items={clips} first={playing} onClose={() => setPlaying(null)} />}
      {listening && (
        <ListenBubble
          spot={listening.spot}
          name={listening.item.name}
          album={listening.item.albumId && { to: `/album?id=${listening.item.albumId}`, cover: listening.item.image }}
          spotify={`https://open.spotify.com/search/${encodeURIComponent(`${listening.item.name} ${listening.item.by.name}`)}`}
          apple={listening.item.url}
          onClose={stopListening}
        />
      )}
    </section>
  );
}
