import { useEffect, useMemo, useState } from "react";
import { tinyCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import ArtistPicker from "./ArtistPicker";
import { dcShows, topSongs, trendingSongs } from "./charts.json";
import { findShows } from "./feed";
import FlipNumber from "./FlipNumber";
import Library from "./Library";
import { packTaste } from "./matchLink";
import MenuBar from "./Menu";
import NewForYou from "./NewForYou";
import { usePlaylists } from "./playlistStore";
import { setName, useProfile } from "./profile";
import { toShow, useSavedShows } from "./savedShows";
import ShareButton from "./ShareButton";
import SongList from "./SongList";
import { toSong } from "./songPool";
import { LEVELS, levelOf, savedSongs } from "./taste";
import TasteCard from "./TasteCard";
import useArea from "./useArea";
import useArtColors from "./useArtColors";
import usePreview from "./usePreview";
import { useFollowed, yourArtists } from "./yourArtists";
import "./AlbumPage.css";
import "./Home.css";
import "./Playlists.css";
import "./ArtistExtras.css";
import "./You.css";

const FEWEST_ARTISTS = 3; // To say anything about their taste
const IDEAS = 10;
const popular = [...topSongs, ...trendingSongs].sort((a, b) => b.streams - a.streams);
const count = (number, word) => number > 0 && `${number} ${word}${number === 1 ? "" : "s"}`;

// Popular songs to begin with: by their artists first, then one of each other artist.
const songIdeasFor = (artists) => {
  const ids = new Set(artists.map(({ id }) => id));
  const theirs = popular.filter(({ artistId }) => ids.has(artistId));
  const others = popular.filter((song, index) => !ids.has(song.artistId) && popular.findIndex(({ artist }) => artist === song.artist) === index);
  return [...new Map([...theirs, ...others].map((song) => [song.id, toSong(song)])).values()].slice(0, IDEAS);
};
const local = dcShows.map(({ artistId, artist, image, pages }) => ({ id: artistId, name: artist, image, pages })).sort((a, b) => b.pages - a.pages);

// The visitor's own page: news from their artists, their taste, and what they keep. It's all kept in
// their browser. New visitors pick their artists first.
export default function YouPage() {
  const { playlists } = usePlaylists();
  const { name } = useProfile();
  const shows = useSavedShows();
  const followed = useFollowed();
  const { area } = useArea([]);
  const preview = usePreview("you");

  const songs = useMemo(() => savedSongs(playlists), [playlists]);
  const artists = useMemo(() => yourArtists(followed, songs), [followed, songs]);
  const level = levelOf(songs);
  const total = songs.reduce((sum, song) => sum + song.streams, 0);
  const isEnough = artists.length >= FEWEST_ARTISTS;
  const [isPicking, setPicking] = useState(!isEnough); // Until they say they're done
  const biggest = songs.reduce((best, song) => (song.streams > (best?.streams ?? -1) ? song : best), null);
  const colors = useArtColors(tinyCover(biggest?.image));

  const songIdeas = useMemo(() => songIdeasFor(artists), [artists]);
  const showIdeas = useMemo(() => {
    const found = new Map([...findShows(artists, area), ...findShows(local, area)].map((show) => [show.id, show]));
    return [...found.values()].slice(0, IDEAS).map((show) => toShow(show, { artistId: show.by.id, artist: show.by.name, image: show.by.image }));
  }, [artists, area]);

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

  const stats = [count(songs.length, "song"), count(playlists.length, "playlist"), count(shows.length, "show"), count(artists.length, "artist")].filter(Boolean);

  return (
    <div className="ap hp pl yo">
      {colors && <div key={biggest.image} className="ap-glow" style={{ "--art-1": colors[0], "--art-2": colors[1] }} />}
      <main>
        <header className="yo-head">
          <p className="ap-kind"><span className="txtx1 is-plain">Your page</span></p>
          <h1 className="pl-heading">{name || "Your page"}</h1>
          <input
            className="ap-title pl-title"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
            placeholder="Your name"
            aria-label="Your name"
            maxLength={24}
            spellCheck={false}
            autoComplete="off"
          />
          <p className="ap-artist">{stats.join(" · ") || "Your music, and what's new with it"}</p>
        </header>

        {isPicking ? (
          <section className="hp-section yo-start">
            <h2 className="tour-title">Who do you listen to?</h2>
            <p className="yo-since">Pick three or more. Their new music, videos and shows land here.</p>
            <ArtistPicker first={artists} />
            <div className="yo-done">
              <button
                type="button"
                disabled={!isEnough}
                onClick={() => {
                  setPicking(false);
                  window.scrollTo(0, 0);
                }}
              >
                {isEnough ? `show me what's new (${artists.length})` : `pick ${FEWEST_ARTISTS - artists.length} more`}
              </button>
            </div>
          </section>
        ) : (
          <>
            {artists.length > 0 && <NewForYou artists={artists} onOpen={() => preview.url && preview.toggle(preview.url)} />}

            {isEnough && (
              <section className="hp-section yo-taste">
                <div>
                  <h2 className="tour-title">Your taste</h2>
                  {total > 0 && (
                    <div className="ap-total">
                      <div>
                        <h3>Your songs&apos; streams:</h3>
                        <p><FlipNumber value={total} /></p>
                      </div>
                    </div>
                  )}
                  <div className="ae">
                    <div>
                      <h3>Your top artists:</h3>
                      <ol>
                        {artists.slice(0, 8).map((artist, index) => (
                          <li key={artist.name} style={{ "--share": artists[0].count ? artist.count / artists[0].count : 0 }}>
                            <span>{String(index + 1).padStart(2, "0")}</span>
                            <ArtistLinks className="ae-city" name={artist.name} id={artist.id} />
                            <span className="ap-streams">{count(artist.count, "song") || "following"}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                    <div>
                      <h3>Your level:</h3>
                      <p className="yo-level">{level?.name ?? "A mystery"}</p>
                      {level ? (
                        <p>Your typical song has <span className="ap-streams">{level.middle.toLocaleString("en-US")}</span> streams</p>
                      ) : (
                        <p>Save three songs to find out how mainstream you are.</p>
                      )}
                      <ul className="yo-scale">
                        {[...LEVELS].reverse().map(({ name }) => <li key={name} aria-current={name === level?.name || undefined}>{name}</li>)}
                      </ul>
                    </div>
                  </div>
                  {!level && <SongList title="Save a few of these:" songs={songIdeas.slice(0, 5)} preview={preview} isNarrow />}
                </div>
                <TasteCard name={name.trim()} artists={artists.slice(0, 5).map(({ name, image }) => ({ name, image }))} level={level} total={total} songs={songs.length}>
                  {songs.length > 0 && <ShareButton label="match with a friend" title={`${name || "My"} taste in music`} url={link} />}
                </TasteCard>
                {songs.length > 0 && <p className="yo-tip">A match link shows your friend your name and up to 24 of your songs, then how well you two match.</p>}
              </section>
            )}

            <Library
              songs={songs}
              playlists={playlists}
              showCount={shows.length}
              artists={artists}
              followCount={followed.length}
              songIdeas={songIdeas}
              showIdeas={showIdeas}
              preview={preview}
            />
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
