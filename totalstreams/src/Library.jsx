import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ArtistPicker from "./ArtistPicker";
import PlaylistCard from "./PlaylistCard";
import { createPlaylist } from "./playlistStore";
import { clearRecentPlays, useRecentPlays } from "./recentPlays";
import SongList from "./SongList";
import YourShows from "./YourShows";

const HINT = "30-second previews from Apple Music";
const inWords = (number, word) => `${number} ${word}${number === 1 ? "" : "s"}`;

// Everything the visitor keeps, one kind at a time. Kinds that are still empty offer something to add.
export default function Library({ songs, playlists, showCount, artists, followCount, songIdeas, showIdeas, preview }) {
  const plays = useRecentPlays();
  const navigate = useNavigate();
  const [chosen, setChosen] = useState(songs.length > 0 ? "songs" : "shows");
  const tabs = [["songs", songs.length], ["playlists", playlists.length], ["shows", showCount], ["artists", followCount], ["played", plays.length]].filter(
    ([name, count]) => name !== "played" || count > 0
  );
  const tab = tabs.some(([name]) => name === chosen) ? chosen : "songs";

  return (
    <section className="hp-section yo-library">
      <div className="hp-heading">
        <h2 className="tour-title">Your library</h2>
        {["songs", "played"].includes(tab) && <p className="yo-hint">{HINT}</p>}
        {tab === "artists" && <p className="yo-hint">Tap to follow. Artists from your saved songs already count.</p>}
      </div>
      <div className="hp-genres" role="group" aria-label="Your library">
        {tabs.map(([name, count]) => (
          <button key={name} type="button" aria-pressed={name === tab} onClick={() => setChosen(name)}>
            {name} {count > 0 && <span>{count}</span>}
          </button>
        ))}
      </div>

      {tab === "songs" && (
        <>
          {songs.length === 0 && <p className="yo-empty">Tap + to save a song. A few to start with:</p>}
          <SongList key={songs.length === 0} songs={songs.length > 0 ? songs : songIdeas} preview={preview} />
        </>
      )}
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
      {tab === "shows" && <YourShows ideas={showIdeas} />}
      {tab === "artists" && <ArtistPicker first={artists} />}
      {tab === "played" && (
        <>
          <SongList songs={plays} preview={preview} note={({ plays }) => inWords(plays, "play")} />
          <button type="button" className="yo-more" onClick={clearRecentPlays}><span className="line">clear recently played</span></button>
        </>
      )}
    </section>
  );
}
