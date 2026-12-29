import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { tinyCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import { topSongs, trendingSongs } from "./charts.json";
import FlipNumber from "./FlipNumber";
import { packTaste } from "./matchLink";
import MenuBar from "./Menu";
import PlaylistCard from "./PlaylistCard";
import { createPlaylist, usePlaylists } from "./playlistStore";
import { setName, useProfile } from "./profile";
import { clearRecentPlays, useRecentPlays } from "./recentPlays";
import { useSavedShows } from "./savedShows";
import ShareButton from "./ShareButton";
import SongCover from "./SongCover";
import SongList from "./SongList";
import { toSong } from "./songPool";
import { artistsOf, FEWEST_SONGS, levelOf, savedSongs } from "./taste";
import useArtColors from "./useArtColors";
import usePreview from "./usePreview";
import YourShows from "./YourShows";
import "./AlbumPage.css";
import "./Home.css";
import "./Playlists.css";
import "./ArtistExtras.css";
import "./You.css";

// Popular songs to begin with, one per artist.
const popular = [...topSongs, ...trendingSongs].sort((a, b) => b.streams - a.streams);
const ideas = popular
  .filter((song, index) => popular.findIndex(({ artist }) => artist === song.artist) === index)
  .slice(0, 9)
  .map(toSong);
const count = (number, word) => number > 0 && `${number} ${word}${number === 1 ? "" : "s"}`;

// The visitor's own page: their shows, playlists, songs and taste. It's all kept in their browser.
export default function YouPage() {
  const { playlists } = usePlaylists();
  const { name } = useProfile();
  const shows = useSavedShows();
  const plays = useRecentPlays();
  const navigate = useNavigate();
  const preview = usePreview("you");

  const songs = useMemo(() => savedSongs(playlists), [playlists]);
  const artists = artistsOf(songs);
  const level = levelOf(songs);
  const isNew = songs.length < FEWEST_SONGS; // Too few to say anything about their taste
  const biggest = songs.reduce((best, song) => (song.streams > (best?.streams ?? -1) ? song : best), null);
  const colors = useArtColors(tinyCover(biggest?.image));

  // Made ahead, as phones only open their share menu right after a tap.
  const [link, setLink] = useState(null);
  useEffect(() => {
    if (songs.length === 0) return;
    let isCurrent = true;
    packTaste(name, songs).then((url) => isCurrent && setLink(url), () => {});
    return () => {
      isCurrent = false;
    };
  }, [name, songs]);

  return (
    <div className="ap hp pl yo">
      {colors && <div key={biggest.image} className="ap-glow" style={{ "--art-1": colors[0], "--art-2": colors[1] }} />}
      <main>
        <div className="ap-main">
          <div className="ap-info">
            <p className="ap-kind"><span className="txtx1 is-plain">Your page</span></p>
            <h1 className="pl-heading">{name || "Your page"}</h1>
            <input
              className={`ap-title pl-title ${name.length > 18 ? "is-long" : name.length > 11 ? "is-medium" : ""}`}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
              placeholder="Your name"
              aria-label="Your name"
              maxLength={24}
              spellCheck={false}
              autoComplete="off"
            />
            <p className="ap-artist">
              {[count(songs.length, "song"), count(playlists.length, "playlist"), count(shows.length, "show")].filter(Boolean).join(" · ") ||
                "Tap + on any song or show to start"}
            </p>

            {songs.length > 0 && <section className="ap-total">
              <div>
                <h2>Your songs&apos; streams:</h2>
                <p><FlipNumber value={songs.reduce((sum, song) => sum + song.streams, 0)} /></p>
              </div>
            </section>}

            {isNew && <SongList title="Start with these:" hint="30-second previews from Apple Music" songs={ideas} preview={preview} isNarrow />}

            {!isNew && (
              <section className="ae">
                <div>
                  <h2>Your top artists:</h2>
                  <ol>
                    {artists.slice(0, 5).map((artist, index) => (
                      <li key={artist.name} style={{ "--share": artist.count / artists[0].count }}>
                        <span>{String(index + 1).padStart(2, "0")}</span>
                        <ArtistLinks className="ae-city" name={artist.name} id={artist.id} />
                        <span className="ap-streams">{count(artist.count, "song")}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <h2>Your taste:</h2>
                  <p className="yo-level">{level?.name ?? "A mystery"}</p>
                  {level && <p>Your typical song has <span className="ap-streams">{level.middle.toLocaleString("en-US")}</span> streams</p>}
                </div>
              </section>
            )}

            {songs.length > 0 && (
              <>
                <div className="ap-links">
                  <ShareButton className="is-main" label="match with a friend" title={`${name || "My"} taste in music`} url={link} />
                </div>
                <p className="yo-tip">Your friend sees your name and up to 24 of your songs, then how well you two match.</p>
              </>
            )}
          </div>

          <div className={`ap-cover ${songs.length ? "" : "is-empty"}`}>
            <SongCover songs={songs} name={name || "Your page"} />
          </div>
        </div>

        <YourShows />

        <section className="hp-section">
          <div className="hp-heading"><h2>Your playlists:</h2></div>
          <div className="hp-row">
            {[...playlists].reverse().map((playlist) => <PlaylistCard key={playlist.id} playlist={playlist} />)}
            <button
              type="button"
              className="hp-card yo-new"
              onClick={() => {
                createPlaylist();
                navigate("/playlists");
              }}
            >
              <span className="hp-tiles is-single">
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>
              </span>
              <span className="hp-name"><span className="line">New playlist</span></span>
            </button>
          </div>
        </section>

        {songs.length > 0 && (
          <SongList title="Saved songs:" hint="30-second previews from Apple Music" songs={songs} preview={preview} />
        )}

        {plays.length > 0 && (
          <>
            <SongList title="Recently played here:" songs={plays} preview={preview} note={({ plays }) => count(plays, "play")} />
            <button type="button" className="yo-more" onClick={clearRecentPlays}><span className="line">clear recently played</span></button>
          </>
        )}
      </main>
      <footer className="ap-footer">
        Your page is saved in this browser, on this device. <br />
        © 2025 Mufugi LLC. All rights reserved.
      </footer>
      <MenuBar />
    </div>
  );
}
