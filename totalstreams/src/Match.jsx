import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { tinyCover } from "./api";
import { fetchAppleSongs } from "./appleMusic";
import Arrow from "./Arrow";
import FlipNumber from "./FlipNumber";
import Footer from "./Footer";
import { packTaste, unpackTaste } from "./matchLink";
import MenuBar from "./Menu";
import { updateSong, usePlaylists } from "./playlistStore";
import { useProfile } from "./profile";
import ShareButton from "./ShareButton";
import SongCover from "./SongCover";
import SongList from "./SongList";
import { artistsOf, FEWEST_SONGS, matchOf, savedSongs } from "./taste";
import useArtColors from "./useArtColors";
import usePreview from "./usePreview";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
import "./Playlists.css";
import "./You.css";

const MOST_NAMES = 12;

// The link leaves out Apple Music's part, so it's looked up once a song is saved.
const findPreview = (song) =>
  fetchAppleSongs({ artist: song.artist, tracks: [song] })
    .then(([found]) => found && updateSong(song.id, { apple: found.url, preview: found.preview }))
    .catch(() => {});

const Taste = ({ friend }) => {
  const { playlists } = usePlaylists();
  const { name } = useProfile();
  const preview = usePreview();
  const mine = useMemo(() => savedSongs(playlists), [playlists]);
  const saved = new Map(mine.map((song) => [song.id, song]));
  const myArtists = new Set(artistsOf(mine).map((artist) => artist.name));

  const [shared, others] = useMemo(() => {
    const before = new Map(savedSongs(playlists).map((song) => [song.id, song]));
    return [friend.songs.filter(({ id }) => before.has(id)).map(({ id }) => before.get(id)), friend.songs];
  }, [friend, playlists]);
  const ids = new Map(friend.songs.map(({ artist, artistId }) => [artist, artistId]));
  const bothLike = friend.artists.filter((artist) => myArtists.has(artist));
  const isOwn = friend.songs.every(({ id }) => saved.has(id)) && friend.artists.length === myArtists.size && friend.name === (name.trim() || "A friend");
  const missing = FEWEST_SONGS - mine.length;
  const isReady = missing <= 0;

  const biggest = friend.songs.reduce((best, song) => (song.streams > best.streams ? song : best));
  const colors = useArtColors(tinyCover(biggest.image));
  const [link, setLink] = useState(null);
  useEffect(() => {
    let isCurrent = true;
    if (mine.length > 0) packTaste(name, mine).then((url) => isCurrent && setLink(url), () => {});
    return () => {
      isCurrent = false;
    };
  }, [name, mine]);

  return (
    <>
      {colors && <div className="ap-glow" style={{ "--art-1": colors[0], "--art-2": colors[1] }} />}
      <div className="ap-main">
        <div className="ap-info">
          <p className="ap-kind">Taste match</p>
          <h1 className={`ap-title ${friend.name.length > 11 ? "is-medium" : ""}`}>
            {name.trim() || "You"} <span className="txtx1 is-plain">×</span> {friend.name}
          </h1>
          <section className="ap-total">
            <div>
              <h2>{isReady ? "You match:" : `${friend.name} saved:`}</h2>
              <p>
                {isReady ? <><FlipNumber value={matchOf(mine, friend)} />%</> : <><FlipNumber value={friend.songs.length} /> {friend.songs.length === 1 ? "song" : "songs"}</>}
              </p>
            </div>
          </section>
          <p className="yo-say" aria-live="polite">
            {isOwn
              ? "This is your own link. Send it to a friend to see how you match."
              : !isReady
                ? `Save ${missing} ${mine.length > 0 ? "more " : ""}${missing === 1 ? "song" : "songs"} to see how you match. You can start with ${friend.name}'s below.`
                : bothLike.length === 0
                  ? `No artists in common yet. ${friend.name} has some for you below.`
                  : "Worked out from the artists and songs you both saved."}
          </p>
          {bothLike.length > 0 && (
            <section className="yo-both">
              <h2>Artists you both like:</h2>
              <p>
                {bothLike.slice(0, MOST_NAMES).map((artist, index) => (
                  <span key={artist}>
                    {index > 0 && ", "}
                    <Link className="line" to={ids.get(artist) ? `/artistinfo?id=${ids.get(artist)}` : `/search?q=${encodeURIComponent(artist)}`}>{artist}</Link>
                  </span>
                ))}
                {bothLike.length > MOST_NAMES && ` and ${bothLike.length - MOST_NAMES} more`}
              </p>
            </section>
          )}
          <div className="ap-links">
            {link && <ShareButton className="is-main" label={isOwn ? "copy your link" : "send yours back"} title={`${name || "My"} taste in music`} url={link} />}
            <Link to="/you"><span>your page</span><Arrow /></Link>
          </div>
        </div>
        <div className="ap-cover"><SongCover songs={friend.songs} name={`${friend.name}'s songs`} /></div>
      </div>
      {shared.length > 0 && !isOwn && <SongList title="You both saved:" songs={shared} preview={preview} />}
      {!isOwn && <SongList title={`Steal from ${friend.name}:`} hint="Tap + to save a song" songs={others} preview={preview} onAdd={findPreview} />}
    </>
  );
};

// Opened from a friend's link, which holds their taste (see matchLink.js).
export default function MatchPage() {
  usePageTitle("Your match");
  const { hash } = useLocation();
  const [read, setRead] = useState({});
  useEffect(() => {
    let isCurrent = true;
    unpackTaste(hash).then(
      (friend) => isCurrent && setRead({ hash, friend }),
      () => isCurrent && setRead({ hash })
    );
    return () => {
      isCurrent = false;
    };
  }, [hash]);

  const isRead = read.hash === hash;
  return (
    <div className="ap hp pl yo">
      <main>
        {isRead && read.friend ? (
          <Taste key={hash} friend={read.friend} />
        ) : (
          <p className="ap-message" role={isRead ? "alert" : "status"}>
            {isRead ? "This match link doesn't work. It may have been cut off, so ask your friend to send it again." : "Loading…"}
            {isRead && <Link to="/you">Go to your page</Link>}
          </p>
        )}
      </main>
      <Footer>
        Matches are worked out in your browser. Nothing is sent to us.
      </Footer>
      <MenuBar />
    </div>
  );
}
