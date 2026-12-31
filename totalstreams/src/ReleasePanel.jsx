import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import AddButton from "./AddButton";
import AlbumLink from "./AlbumLink";
import Arrow from "./Arrow";
import ArtistLinks from "./ArtistLinks";
import { findTracks } from "./feed";
import PreviewButton from "./PreviewButton";
import { introduce } from "./recentPlays";
import { showDay } from "./tour";
import usePreview from "./usePreview";
import "./ReleasePanel.css";

const lengthOf = (ms) => (ms ? `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}` : "");

// A new release in the pop-up (see Reader.jsx): its cover and every song, to play and save without leaving.
// One preview follows another. `item` is a release from feed.js. Its songs load once it's in the middle.
export default function ReleasePanel({ item, isNear, isResting, position, onClose }) {
  const { data: songs, isPending, isError } = useQuery({
    queryKey: ["release", item.id],
    queryFn: () => findTracks(item),
    enabled: isResting,
    staleTime: Infinity,
    retry: 1,
  });
  const playable = (songs ?? []).filter(({ preview }) => preview);
  const preview = usePreview().from(playable);
  const isPlaying = playable.some((song) => song.preview === preview.url);
  useEffect(() => introduce(songs ?? []), [songs]);

  const isOut = new Date(item.at) <= Date.now();
  const isOld = Date.now() - new Date(item.at) > 300 * 24 * 60 * 60 * 1000; // Then the day needs its year
  // Its page here, with every song's streams.
  const page = item.albumId ? { to: `/album?id=${item.albumId}` } : { find: { album: item.name, artist: item.by.name, artistId: item.by.id } };
  const search = encodeURIComponent(`${item.name} ${item.by.name}`);
  const cover = isNear && <img src={item.image} alt="" />;
  return (
    <div className="rs">
      {isOut ? (
        <AlbumLink {...page} className="rs-cover" aria-label={`Open ${item.name}`}>{() => cover}</AlbumLink>
      ) : (
        <span className="rs-cover">{cover}</span>
      )}
      <div className="rs-side">
        <button type="button" className="rs-close" aria-label="Close" onClick={onClose}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </button>
        <p className="rs-kind">{item.type} · {isOut ? "" : "out "}{showDay(item.at)}{isOld && `, ${item.at.slice(0, 4)}`}</p>
        <h2 className="rs-name" data-nav="">{item.name}</h2>
        <p className="rs-by"><ArtistLinks name={item.by.name} id={item.by.id} /></p>
        <div className="rs-buttons">
          {playable.length > 0 && (
            <button type="button" onClick={() => preview.toggle(isPlaying ? preview.url : playable[0].preview)}>
              {isPlaying ? "pause" : playable.length > 1 ? "play previews" : "play preview"}
            </button>
          )}
          {isOut && (
            <AlbumLink {...page}>
              {(message) => <>{message ?? `open ${item.type === "EP" ? "EP" : item.type.toLowerCase()}`} <Arrow /></>}
            </AlbumLink>
          )}
        </div>
        {isPending && <p className="rs-note" role="status">Finding the songs…</p>}
        {(isError || songs?.length === 0) && <p className="rs-note">{isOut ? "Couldn't load the songs. Please try again in a minute." : "The songs aren't listed yet."}</p>}
        {songs?.length > 0 && (
          <ol className="rs-songs">
            {songs.map((song, index) => {
              const number = String(index + 1).padStart(2, "0");
              return (
                <li key={song.id} className={song.preview && song.preview === preview.url ? "is-on" : undefined}>
                  {song.preview ? <PreviewButton number={number} name={song.name} url={song.preview} preview={preview} /> : <span className="ap-number">{number}</span>}
                  {song.preview ? (
                    <button type="button" className="rs-song" tabIndex={-1} onClick={() => preview.toggle(song.preview)}>{song.name}</button>
                  ) : (
                    <span className="rs-song">{song.name}</span>
                  )}
                  <span className="rs-length">{lengthOf(song.length)}</span>
                  <AddButton song={song} className="hp-icon" />
                </li>
              );
            })}
          </ol>
        )}
        <div className="rs-links">
          <a href={item.url} target="_blank" rel="noreferrer"><span className="line">Apple Music</span></a>
          <a href={`https://open.spotify.com/search/${search}`} target="_blank" rel="noreferrer"><span className="line">Spotify</span></a>
          {position}
        </div>
      </div>
    </div>
  );
}
