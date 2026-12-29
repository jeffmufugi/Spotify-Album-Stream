import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { largeCover, tinyCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import { appleSearch } from "./appleMusic";
import { BILLION } from "./artist";
import { topSongs } from "./charts.json";
import ExportPlaylist from "./ExportPlaylist";
import FlipNumber from "./FlipNumber";
import ListenBubble from "./ListenBubble";
import MenuBar from "./Menu";
import { toSong } from "./songPool";
import { addSong, createPlaylist, deletePlaylist, hasSong, removeSong, renamePlaylist, setCurrent, usePlaylists } from "./playlistStore";
import PreviewButton from "./PreviewButton";
import tapSpot from "./tapSpot";
import useArtColors from "./useArtColors";
import usePreview from "./usePreview";
import "./AlbumPage.css";
import "./Home.css";
import "./Playlists.css";

const TILES = 6; // One big and five small squares fill the cover
const MOST_IDEAS = 10;

const ideas = topSongs.map(toSong);
const countSongs = (count) => `${count} ${count === 1 ? "song" : "songs"}`;
const titleSize = (name) => (name.length > 18 ? "is-long" : name.length > 11 ? "is-medium" : "");

// Built from the songs' art. The most streamed song gets the big square.
const Cover = ({ songs, name }) => {
  const art = [...new Set([...songs].sort((a, b) => b.streams - a.streams).map(({ image }) => image))].slice(0, TILES);
  return (
    <div className="pl-cover" role="img" aria-label={`${name} cover`}>
      {Array.from({ length: TILES }, (_, index) =>
        art[index] ? <img key={art[index]} src={largeCover(art[index])} alt="" /> : <span key={index} />
      )}
    </div>
  );
};

// A second tap within the button confirms.
const DeleteButton = ({ onDelete }) => {
  const [isSure, setSure] = useState(false);
  return (
    <button type="button" onClick={() => (isSure ? onDelete() : setSure(true))} onBlur={() => setSure(false)}>
      {isSure ? "tap again to delete" : "delete"}
    </button>
  );
};

export default function PlaylistsPage() {
  const { playlists, currentId } = usePlaylists();
  const playlist = playlists.find(({ id }) => id === currentId) ?? playlists.at(-1);
  const songs = playlist?.songs ?? [];
  const total = songs.reduce((sum, song) => sum + song.streams, 0);
  const billions = songs.filter(({ streams }) => streams >= BILLION).length;
  const biggest = songs.reduce((best, song) => (song.streams > (best?.streams ?? -1) ? song : best), null);
  const colors = useArtColors(tinyCover(biggest?.image));

  // When a preview ends, the next song's begins, so a playlist plays through like a mixtape.
  const playable = songs.filter(({ preview }) => preview);
  const preview = usePreview(playlist?.id, (url) => {
    const next = playable[playable.findIndex((song) => song.preview === url) + 1];
    if (next) preview.toggle(next.preview);
  });

  const [listening, setListening] = useState(null); // the song the bubble is for, and where it opens
  const stopListening = useCallback(() => setListening(null), []);
  const heard = listening?.song;
  const heardColors = useArtColors(tinyCover(heard?.image));
  const listenTo = (song) => (event) => {
    const spot = tapSpot(event);
    if (spot) setListening({ song, spot });
  };

  const suggestions = ideas.filter(({ id }) => !playlist || !hasSong(playlist, id)).slice(0, MOST_IDEAS);

  return (
    <div className="ap hp pl">
      {colors && <div key={biggest.image} className="ap-glow" style={{ "--art-1": colors[0], "--art-2": colors[1] }} />}
      <main>
        <div className="ap-main">
          <div className="ap-info">
            <nav className="pl-tabs" aria-label="Your playlists">
              {playlists.map(({ id, name }) => (
                <button key={id} type="button" aria-pressed={id === playlist.id} onClick={() => setCurrent(id)}>
                  <span className="line">{name || "Untitled"}</span>
                </button>
              ))}
              <button type="button" onClick={() => createPlaylist()}><span className="line">+ new</span></button>
            </nav>

            {playlist ? (
              <>
                <h1 className="pl-heading">{playlist.name || "Untitled"}</h1>
                <input
                  className={`ap-title pl-title ${titleSize(playlist.name)}`}
                  value={playlist.name}
                  onChange={(event) => renamePlaylist(playlist.id, event.target.value)}
                  onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
                  placeholder="Name it"
                  aria-label="Playlist name"
                  maxLength={24}
                  spellCheck={false}
                  autoComplete="off"
                />
              </>
            ) : (
              <h1 className="ap-title">Make a playlist</h1>
            )}
            <p className="ap-artist">
              {songs.length > 0
                ? [countSongs(songs.length), billions > 0 && `${billions} over a billion`].filter(Boolean).join(" · ")
                : "Tap + on a song below to start"}
            </p>

            <section className="ap-total">
              <div>
                <h2>Combined streams:</h2>
                <p><FlipNumber value={total} /></p>
              </div>
            </section>

            {songs.length > 0 && (
              <section className="ap-tracks is-airy">
                <h2>Songs:</h2>
                {playable.length > 0 && <p className="ap-hint">30-second previews from Apple Music</p>}
                <ol className="is-single">
                  {songs.map((song, index) => {
                    const number = String(index + 1).padStart(2, "0");
                    return (
                      <li key={song.id} className="ap-track">
                        {song.preview ? (
                          <PreviewButton number={number} name={song.name} url={song.preview} preview={preview} />
                        ) : (
                          <span className="ap-number">{number}</span>
                        )}
                        <div className="ap-row">
                          <span className="ap-name">
                            <Link to={`/album?id=${song.albumId}`} onClick={listenTo(song)} className="ap-open line" aria-haspopup="dialog">{song.name}</Link>
                            <ArtistLinks name={song.artist} id={song.artistId} />
                          </span>
                          <span className="ap-streams">{song.streams ? song.streams.toLocaleString("en-US") : "—"}</span>
                        </div>
                        <button
                          type="button"
                          className="pl-icon"
                          aria-label={`Remove ${song.name}`}
                          onClick={() => {
                            if (preview.url === song.preview && song.preview) preview.toggle(song.preview);
                            removeSong(playlist.id, song.id);
                          }}
                        >
                          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            {playlist && (
              <div className="ap-links">
                {playable.length > 0 && (
                  <button type="button" className="is-main" onClick={() => preview.toggle(preview.url ?? playable[0].preview)}>
                    {preview.url ? "stop" : "play the mixtape"}
                  </button>
                )}
                {songs.length > 0 && <ExportPlaylist songs={songs} colors={colors} />}
                <DeleteButton key={playlist.id} onDelete={() => deletePlaylist(playlist.id)} />
              </div>
            )}
          </div>

          <div className={`ap-cover ${songs.length ? "" : "is-empty"}`}>
            <Cover songs={songs} name={playlist?.name || "Playlist"} />
          </div>
        </div>

        {suggestions.length > 0 && (
          <section className="hp-section ap-tracks pl-ideas">
            <h2>Add a song:</h2>
            <p className="pl-tip">
              Or <Link to="/search">search for any song</Link>, tap it and choose “Add to playlist”.
            </p>
            <ol style={{ "--rows": Math.ceil(suggestions.length / 2) }} className={suggestions.length > 1 ? undefined : "is-single"}>
              {suggestions.map((song) => (
                <li key={song.id}>
                  <button type="button" className="pl-idea" onClick={() => addSong(song)} aria-label={`Add ${song.name} by ${song.artist}`}>
                    <img src={song.image} alt="" width="40" height="40" loading="lazy" decoding="async" />
                    <span className="ap-name">
                      <span className="line">{song.name}</span>
                      <span className="pl-artist">{song.artist}</span>
                    </span>
                    <span className="ap-streams">{song.streams.toLocaleString("en-US")}</span>
                    <span className="pl-icon">
                      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}

        {heard && (
          <ListenBubble
            spot={listening.spot}
            name={heard.name}
            album={{ to: `/album?id=${heard.albumId}`, cover: tinyCover(heard.image) }}
            spotify={`https://open.spotify.com/track/${heard.id}`}
            apple={heard.apple ?? appleSearch(heard.name, heard.artist)}
            song={heard}
            colors={heardColors}
            onClose={stopListening}
          />
        )}
      </main>
      <footer className="ap-footer">
        Playlists are saved in this browser, on this device. <br />
        © 2025 Mufugi LLC. All rights reserved.
      </footer>
      <MenuBar />
    </div>
  );
}
