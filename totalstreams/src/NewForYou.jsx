import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { visitBefore } from "./lastVisit";
import ArtistLinks from "./ArtistLinks";
import { findFirstSongs, findReleases, findVideos, spreadOut } from "./feed";
import feedRows, { emptyRows, rowsAtFirst, SHAPES } from "./feedRows";
import PlayRelease from "./PlayRelease";
import Reader, { PlayIcon, PopUpLink, VideoLink } from "./Reader";
import { introduce } from "./recentPlays";
import ShuffleButton from "./ShuffleButton";
import { drawArtists, drawItems } from "./shuffleFeed";
import { showDay } from "./tour";
import useSize from "./useSize";

export const MOST_ARTISTS = 12;
const MOST_CHANNELS = 6; // Their videos take the longest to look up
const VIDEOS = 10; // At once
const HOUR = 60 * 60 * 1000;

// Releases and videos from the visitor's artists only, in rows that fill the width: the newest first, until
// they shuffle. Shuffling also brings in `others`, whose music they saved without following them. The play
// button on a release plays it right there, and the rest of its card opens it.
const columnsOf = (shapes) => ({ gridTemplateColumns: shapes.map((shape) => `minmax(0, ${shape}fr)`).join(" ") });

export default function NewForYou({ artists, others, preview }) {
  const size = useSize();
  const [isLong, setLong] = useState(false);
  const before = visitBefore();
  const [playing, setPlaying] = useState(null);
  const [opened, setOpened] = useState(null); // The release in the pop-up

  const client = useQueryClient();
  const [mix, setMix] = useState(null); // After a shuffle: { artists, releases, videos, round }
  const [isShuffling, setShuffling] = useState(false);
  const seen = useRef(new Set());

  const known = artists.filter(({ id }) => id).slice(0, MOST_ARTISTS);
  const key = known.map(({ id }) => id).sort().join();
  const options = { staleTime: HOUR, retry: false };
  const isOn = known.length > 0;
  const releaseQuery = (from) => ({ queryKey: ["yourReleases", from.map(({ id }) => id).sort().join()], queryFn: () => findReleases(from), ...options });
  const videoQuery = (from) => ({ queryKey: ["yourVideos", from.map(({ id }) => id).sort().join()], queryFn: () => findVideos(from), ...options });
  const releases = useQuery({ ...releaseQuery(known), enabled: isOn });
  const videos = useQuery({ ...videoQuery(known.slice(0, MOST_CHANNELS)), enabled: isOn });
  useEffect(() => setMix(null), [key]); // They follow someone new
  const shownReleases = mix?.releases ?? spreadOut(releases.data ?? [], known);
  const shownVideos = mix?.videos ?? spreadOut(videos.data ?? [], known.slice(0, MOST_CHANNELS)).slice(0, VIDEOS);

  // Found ahead, as phones only play sound right after a tap.
  const ids = shownReleases.map(({ id }) => id).sort().join();
  const { data: firstSongs } = useQuery({ queryKey: ["firstSongs", ids], queryFn: () => findFirstSongs(shownReleases), ...options, enabled: ids !== "" });
  useEffect(() => introduce(Object.values(firstSongs ?? {})), [firstSongs]);

  const isLoading = releases.isLoading || videos.isLoading;
  const rows = isLoading ? [] : feedRows(shownReleases, shownVideos, size);
  const shown = isLong ? rows : rows.slice(0, rowsAtFirst(size));
  const player = preview.from(rows.flat().flatMap(({ id }) => firstSongs?.[id] ?? []));
  const isNew = ({ at }) => before && new Date(at) > before && new Date(at) < Date.now();
  const fresh = rows.flat().filter(isNew).length;
  const names = mix ? [...new Set(shown.flat().map(({ by }) => by.name))] : known.map(({ name }) => name);
  const from = `${names.slice(0, 3).join(", ")}${names.length > 3 ? ` and ${names.length - 3} more` : ""}`;

  const shuffle = async () => {
    if (isShuffling) return;
    setShuffling(true);
    const pool = [...artists.filter(({ id }) => id), ...others];
    const next = drawArtists(pool, MOST_ARTISTS, new Set(pool.length > MOST_ARTISTS ? (mix?.artists ?? known).map(({ id }) => id) : []));
    const channels = pool.length > MOST_CHANNELS ? next.slice(0, MOST_CHANNELS) : next;
    const [allReleases, allVideos] = await Promise.all([
      client.fetchQuery(releaseQuery(next)).catch(() => []),
      client.fetchQuery(videoQuery(channels)).catch(() => []),
    ]);
    const all = [...allReleases, ...allVideos];
    const current = shown.flat().map(({ id }) => id);
    for (const id of current) seen.current.add(id);
    if (all.filter(({ id }) => !seen.current.has(id)).length < current.length / 2) seen.current = new Set(current); // They've been through it all
    if (all.length > 0) {
      setMix({
        artists: next,
        releases: drawItems(allReleases, next, seen.current),
        videos: drawItems(allVideos, channels, seen.current).slice(0, VIDEOS),
        round: (mix?.round ?? 0) + 1,
      });
    }
    setShuffling(false);
  };

  return (
    <section className={`hp-section yo-feed ${mix ? "is-mixed" : ""}`} aria-busy={isShuffling}>
      <div className="hp-heading">
        <h2 className="tour-title">New for you</h2>
        {!isLoading && rows.flat().length > 1 && <ShuffleButton onClick={shuffle} />}
      </div>
      <p className="yo-since">
        {mix ? (
          <>A mix from {from} · <button type="button" onClick={() => setMix(null)}><span className="line">newest first</span></button></>
        ) : fresh > 0 ? `${fresh} new since your last visit` : names.length > 0 && `From ${from}`}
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
          <ul key={`${mix?.round ?? 0} ${row[0].id}`} className="yo-line" style={columnsOf(rows.length === 1 && spare > 1 ? [...shapes, spare] : shapes)}>
            {row.map((item, at) => {
              const tag = item.kind === "video" ? "Video" : item.type;
              return (
                <li key={item.id} className="hp-card">
                  <span className="yo-pic hp-video" style={{ aspectRatio: shapes[at] }}>
                    <img src={item.image} alt="" loading="lazy" decoding="async" />
                    <span className={`tour-near ${isNew(item) ? "is-new" : ""}`}>{isNew(item) ? `New ${tag.toLowerCase()}` : tag}</span>
                    {item.kind === "video" ? <PlayIcon /> : firstSongs?.[item.id] && <PlayRelease song={firstSongs[item.id]} preview={player} />}
                  </span>
                  {item.kind === "video" ? (
                    <VideoLink video={item} onPlay={setPlaying} className="tour-name ap-open"><span className="line">{item.name}</span></VideoLink>
                  ) : (
                    <PopUpLink url={item.url} onOpen={() => setOpened(item)} className="tour-name ap-open" aria-haspopup="dialog">
                      <span className="line">{item.name}</span>
                    </PopUpLink>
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
      {opened && <Reader kind="releases" items={rows.flat().filter(({ kind }) => kind === "release")} first={opened} onClose={() => setOpened(null)} />}
    </section>
  );
}
