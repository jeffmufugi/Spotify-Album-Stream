import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { visitBefore } from "./lastVisit";
import ArtistLinks from "./ArtistLinks";
import { findReleases, findVideos } from "./feed";
import feedRows, { emptyRows, rowsAtFirst, SHAPES } from "./feedRows";
import ListenBubble from "./ListenBubble";
import Reader, { PlayIcon, VideoLink } from "./Reader";
import tapSpot from "./tapSpot";
import { showDay } from "./tour";
import useSize from "./useSize";

const MOST_ARTISTS = 12;
const MOST_CHANNELS = 6; // Their videos take the longest to look up
const HOUR = 60 * 60 * 1000;

// Releases and videos from the visitor's artists only, in rows that fill the width.
const columnsOf = (shapes) => ({ gridTemplateColumns: shapes.map((shape) => `minmax(0, ${shape}fr)`).join(" ") });

export default function NewForYou({ artists, onOpen }) {
  const size = useSize();
  const [isLong, setLong] = useState(false);
  const before = visitBefore();
  const [playing, setPlaying] = useState(null);
  const [listening, setListening] = useState(null);
  const stopListening = useCallback(() => setListening(null), []);

  const known = artists.filter(({ id }) => id).slice(0, MOST_ARTISTS);
  const key = known.map(({ id }) => id).sort().join();
  const options = { staleTime: HOUR, retry: false, enabled: known.length > 0 };
  const releases = useQuery({ queryKey: ["yourReleases", key], queryFn: () => findReleases(known), ...options });
  const videos = useQuery({ queryKey: ["yourVideos", key], queryFn: () => findVideos(known.slice(0, MOST_CHANNELS)), ...options });

  const isLoading = releases.isLoading || videos.isLoading;
  const rows = isLoading ? [] : feedRows(releases.data ?? [], videos.data ?? [], size);
  const shown = isLong ? rows : rows.slice(0, rowsAtFirst(size));
  const isNew = ({ at }) => before && new Date(at) > before && new Date(at) < Date.now();
  const fresh = rows.flat().filter(isNew).length;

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
      <h2 className="tour-title">New for you</h2>
      <p className="yo-since">
        {fresh > 0 ? `${fresh} new since your last visit` : known.length > 0 && `From ${known.slice(0, 3).map(({ name }) => name).join(", ")}${known.length > 3 ? ` and ${known.length - 3} more` : ""}`}
      </p>
      {!isLoading && rows.length === 0 && <p className="yo-empty">Nothing new from your artists right now. Follow a few more in your library below.</p>}
      {isLoading &&
        emptyRows(size).map((row, index) => (
          <ul key={index} className="yo-line" aria-busy="true" style={columnsOf(row.map((kind) => SHAPES[kind]))}>
            {row.map((kind, at) => <li key={at} className="hp-card"><span className="yo-pic" style={{ aspectRatio: SHAPES[kind] }} /></li>)}
          </ul>
        ))}
      {shown.map((row) => {
        const shapes = row.map(({ kind }) => (kind === "video" ? SHAPES.v : SHAPES.r));
        const spare = rowsAtFirst(size) === 6 ? 0 : 4.5 - shapes.reduce((sum, shape) => sum + shape, 0);
        return (
          <ul key={row[0].id} className="yo-line" style={columnsOf(rows.length === 1 && spare > 1 ? [...shapes, spare] : shapes)}>
            {row.map((item, at) => {
              const tag = item.kind === "video" ? "Video" : item.type;
              return (
                <li key={item.id} className="hp-card">
                  <span className="yo-pic hp-video" style={{ aspectRatio: shapes[at] }}>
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
        );
      })}
      {rows.length > rowsAtFirst(size) && (
        <button type="button" className="yo-more" onClick={() => setLong(!isLong)}><span className="line">{isLong ? "show less" : "show more"}</span></button>
      )}
      {playing && <Reader kind="videos" items={rows.flat().filter(({ kind }) => kind === "video")} first={playing} onClose={() => setPlaying(null)} />}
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
