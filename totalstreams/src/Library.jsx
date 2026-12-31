import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Following from "./Following";
import PlaylistCard from "./PlaylistCard";
import { createPlaylist } from "./playlistStore";
import { clearRecentPlays, useRecentPlays } from "./recentPlays";
import SongList from "./SongList";
import YourShows from "./YourShows";

const HINT = "30-second previews provided courtesy of iTunes";
const inWords = (number, word) => `${number} ${word}${number === 1 ? "" : "s"}`;

// Only what the visitor kept, one kind at a time. Suggestions are for the sections above it.
export default function Library({ songs, playlists, showCount, followCount, preview }) {
  const plays = useRecentPlays();
  const navigate = useNavigate();
  const tabs = [["songs", songs.length], ["playlists", playlists.length], ["shows", showCount], ["artists", followCount], ["history", plays.length]];
  const [tab, setTab] = useState(() => (tabs.find(([, count]) => count > 0) ?? tabs[0])[0]);

  return (
    <section className="hp-section yo-library">
      <div className="hp-heading">
        <h2 className="tour-title">Your library</h2>
        {["songs", "history"].includes(tab) && <p className="yo-hint">{HINT}</p>}
      </div>
      <div className="hp-genres" role="group" aria-label="Your library">
        {tabs.map(([name, count]) => (
          <button key={name} type="button" aria-pressed={name === tab} onClick={() => setTab(name)}>
            {name} {count > 0 && <span>{count}</span>}
          </button>
        ))}
      </div>

      {tab === "songs" && (songs.length > 0 ? <SongList songs={songs} preview={preview} /> : <p className="yo-empty">Tap + on any song, and it&apos;s kept here.</p>)}
      {tab === "playlists" && (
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
      )}
      {tab === "shows" && <YourShows />}
      {tab === "artists" && <Following />}
      {tab === "history" &&
        (plays.length > 0 ? (
          <>
            <SongList songs={plays} preview={preview} note={({ plays }) => inWords(plays, "play")} />
            <button type="button" className="yo-more" onClick={clearRecentPlays}><span className="line">clear history</span></button>
          </>
        ) : (
          <p className="yo-empty">Songs you play here show up in your history.</p>
        ))}
    </section>
  );
}
