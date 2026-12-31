import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { tinyCover } from "./api";
import { hasAccounts, useAccount } from "./account";
import ArtistPicker from "./ArtistPicker";
import FollowSaved from "./FollowSaved";
import Footer from "./Footer";
import Friends from "./Friends";
import InstallApp from "./InstallApp";
import JumpBackIn from "./JumpBackIn";
import Library from "./Library";
import { packTaste } from "./matchLink";
import MenuBar from "./Menu";
import NewForYou from "./NewForYou";
import { usePlaylists } from "./playlistStore";
import { useProfile } from "./profile";
import Saved from "./Saved";
import { useSavedItems } from "./savedItems";
import { useSavedShows } from "./savedShows";
import Account from "./SignIn";
import ShowsForYou from "./ShowsForYou";
import SongsForYou from "./SongsForYou";
import YouName from "./YouName";
import YourTaste from "./YourTaste";
import { levelOf, savedSongs } from "./taste";
import useArtColors from "./useArtColors";
import usePreview from "./usePreview";
import { savedArtists, useFollowed, withCounts } from "./yourArtists";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
import "./Playlists.css";
import "./ArtistExtras.css";
import "./You.css";

const FEWEST_ARTISTS = 3; // To fill the page
const count = (number, word) => number > 0 && `${number} ${word}${number === 1 ? "" : "s"}`;

// The visitor's own page. What's "for you" comes only from the artists they follow, and what's "your" is
// only what they kept. It's all saved in their browser. Someone who follows nobody picks artists first.
export default function YouPage() {
  usePageTitle("You");
  const { playlists } = usePlaylists();
  const { name } = useProfile();
  const user = useAccount();
  const shows = useSavedShows();
  const kept = useSavedItems();
  const followed = useFollowed();
  const preview = usePreview();

  const songs = useMemo(() => savedSongs(playlists), [playlists]);
  const saved = useMemo(() => savedArtists(songs), [songs]);
  const artists = useMemo(() => withCounts(followed, saved), [followed, saved]);
  // Whose songs or albums they saved without following them, for shuffling what's new.
  const others = useMemo(() => {
    const albums = kept.filter(({ kind, artistId }) => kind === "album" && artistId).map(({ artistId, artist }) => ({ id: artistId, name: artist, count: 1 }));
    const all = new Map([...albums, ...saved.filter(({ id }) => id)].map((artist) => [artist.id, artist]));
    for (const { id } of followed) all.delete(id);
    return [...all.values()];
  }, [kept, saved, followed]);
  const level = levelOf(songs);
  const total = songs.reduce((sum, song) => sum + song.streams, 0);
  const isEnough = artists.length >= FEWEST_ARTISTS;
  const [isPicking, setPicking] = useState(false); // Until they say they're done
  if (followed.length === 0 && !isPicking) setPicking(true);
  const biggest = songs.reduce((best, song) => (song.streams > (best?.streams ?? -1) ? song : best), null);
  const colors = useArtColors(tinyCover(biggest?.image));

  // Made ahead, as phones only open their share menu right after a tap.
  const [link, setLink] = useState(null);
  useEffect(() => {
    if (!songs.some(({ albumId }) => albumId)) return setLink(null);
    let isCurrent = true;
    packTaste(name, songs).then((url) => isCurrent && setLink(url), () => {});
    return () => {
      isCurrent = false;
    };
  }, [name, songs]);

  // After saying yes to an invite. The sections above it are still loading, so it holds on for a moment.
  const isToFriends = useLocation().state?.to === "friends";
  useEffect(() => {
    if (!isToFriends) return;
    const go = () => document.querySelector(".fr")?.scrollIntoView({ block: "center" });
    const timers = [100, 700, 1500, 2500].map((wait) => setTimeout(go, wait));
    const stop = () => timers.forEach(clearTimeout);
    for (const type of ["wheel", "touchstart", "keydown"]) window.addEventListener(type, stop, { passive: true, once: true });
    return () => {
      stop();
      for (const type of ["wheel", "touchstart", "keydown"]) window.removeEventListener(type, stop);
    };
  }, [isToFriends]);

  const stats = [count(songs.length, "song"), count(playlists.length, "playlist"), count(shows.length, "show"), count(artists.length, "artist"), kept.length > 0 && `${kept.length} saved`].filter(Boolean);

  return (
    <div className="ap hp pl yo">
      {colors && <div key={biggest.image} className="ap-glow" style={{ "--art-1": colors[0], "--art-2": colors[1] }} />}
      <main>
        <header className="yo-head">
          <p className="ap-kind"><span className="txtx1 is-plain">Your page</span></p>
          <YouName />
          <div className="yo-under">
            <div>
              {stats.length > 0 && <p className="ap-artist">{stats.join(" · ")}</p>}
              {!name && <p className="yo-why">This page is all yours. Put your name, or any alias, on it.</p>}
              {name && stats.length === 0 && <p className="yo-why">Your music, and what&apos;s new with it.</p>}
              <InstallApp />
            </div>
            {hasAccounts && (
              <div className="yo-save">
                {!user && <p className="yo-why">Sign in to keep your page on every device and add friends. It&apos;s optional.</p>}
                <Account onEnter={() => setPicking(false)} />
              </div>
            )}
          </div>
        </header>

        {isPicking ? (
          <section className="hp-section yo-start">
            <h2 className="tour-title">Who do you listen to?</h2>
            <p className="yo-since">Pick three or more. Their new music, videos and shows land here.{followed.length === 0 && saved.length > 0 && <> Or <FollowSaved artists={saved} /></>}</p>
            <ArtistPicker first={saved} />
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
            <NewForYou artists={artists} others={others} preview={preview} />
            <ShowsForYou artists={followed} />
            <SongsForYou artists={artists} saved={songs} preview={preview} />
            <JumpBackIn />
          </>
        )}
        {(!isPicking || kept.length > 0) && <Saved />}
        {(!isPicking || songs.length + playlists.length + shows.length > 0) && (
          <Library songs={songs} playlists={playlists} showCount={shows.length} followCount={followed.length} preview={preview} />
        )}
        {isEnough && !isPicking && <YourTaste name={name.trim()} followed={followed} artists={artists} songs={songs} level={level} total={total} link={link} />}
        {hasAccounts && !isPicking && <Friends name={name.trim()} followed={followed} />}
      </main>
      <Footer>
        {user ? "Your page is saved to your account." : "Your page is saved in this browser, on this device."} <Link to="/privacy">Privacy</Link>
      </Footer>
      <MenuBar />
    </div>
  );
}
