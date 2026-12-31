import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Arrow from "./Arrow";
import ArtistPicker from "./ArtistPicker";
import CloseToYours from "./CloseToYours";
import Footer from "./Footer";
import MenuBar from "./Menu";
import readVibe from "./readVibe";
import ShareButton from "./ShareButton";
import { findSimilar } from "./similarArtists";
import SongList from "./SongList";
import useArtColors from "./useArtColors";
import usePreview from "./usePreview";
import { FEWEST, MOST, packVibe, unpackVibe } from "./vibeLink";
import { sameSize, useFollowed } from "./yourArtists";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
import "./Playlists.css";
import "./You.css";
import "./TheirVibe.css";

const PLACES = 6;
const TOGETHER = 40;
const listNames = (names) => new Intl.ListFormat("en-US").format(names);

// Who they listen to. With ?me in the address it's someone picking for themselves, sent here by a friend.
const Pick = ({ isMe, start }) => {
  const navigate = useNavigate();
  const [name, setName] = useState(start?.name ?? "");
  const [picked, setPicked] = useState(start?.artists ?? []);
  const toggle = ({ id, name, image }) =>
    setPicked((before) => (before.some((artist) => artist.id === id) ? before.filter((artist) => artist.id !== id) : before.length < MOST ? [...before, { id, name, image }] : before));
  const missing = FEWEST - picked.length;
  return (
    <>
      <header className="yo-head">
        <p className="ap-kind"><span className="txtx1 is-plain">{isMe ? "Your vibe" : "Read someone"}</span></p>
        <h1 className="ap-title">{isMe ? "What's your vibe?" : "What's their vibe?"}</h1>
        <div className="yo-under">
          <p className="yo-why">{isMe ? "Pick artists you love. You'll get your vibe, and a link to send back." : "Pick artists they love. You'll get their sound, what to play them, and where you two meet."}</p>
          {!isMe && <ShareButton className="tv-ask" label="or ask them to pick" title="What's your vibe?" url={`${window.location.origin}/vibe?me`} />}
        </div>
      </header>
      <section className="hp-section yo-start">
        <label className="tv-name">
          {isMe ? "Your name" : "Their name"}
          <input type="text" autoComplete="off" placeholder="optional" maxLength={24} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <h2 className="tour-title">{isMe ? "Who do you listen to?" : "Who do they listen to?"}</h2>
        <p className="yo-since" aria-live="polite">{picked.length === MOST ? `That's ${MOST}, the most you can pick.` : `Three is enough. Five or more says a lot.`}</p>
        <ArtistPicker picked={picked} onToggle={toggle} />
        <div className="yo-done">
          <button type="button" disabled={missing > 0} onClick={() => navigate(`/vibe${isMe ? "?me" : ""}#${packVibe(name, picked)}`)}>
            {missing > 0 ? `pick ${missing} more` : `${isMe ? "see your vibe" : "read their vibe"} (${picked.length})`}
          </button>
        </div>
      </section>
    </>
  );
};

// Where their taste meets the visitor's, from the artists the visitor follows.
const YouTwo = ({ name, artists, close }) => {
  const followed = useFollowed();
  const key = followed.map(({ id }) => id).sort().join();
  const { data } = useQuery({ queryKey: ["closeToMine", key], queryFn: () => findSimilar(followed, 200), enabled: followed.length >= FEWEST });
  if (followed.length < FEWEST) {
    return (
      <section className="hp-section tv-two">
        <h2 className="tour-title">You two</h2>
        <p className="yo-since"><Link className="line" to="/you">Follow three artists of your own</Link> to see where you and {name || "they"} meet.</p>
      </section>
    );
  }
  if (!data) return null;
  const mine = new Set(followed.map(({ id }) => id));
  const both = artists.filter(({ id }) => mine.has(id));
  const yours = close.filter(({ id }) => mine.has(id));
  const theirs = new Map(close.map((artist) => [artist.id, artist]));
  const picks = new Set(artists.map(({ id }) => id));
  const near = data.filter(({ id }) => picks.has(id)); // Theirs that are close to yours
  const together = data
    .filter(({ id }) => theirs.has(id) && !mine.has(id))
    .map((artist) => ({ ...artist, score: artist.score * theirs.get(artist.id).score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, PLACES);
  const who = name || "They";
  const says = [
    both.length > 0 && `You both love ${listNames(both.map((artist) => artist.name))}.`,
    yours.length > 0 && `${who} would probably get into your ${listNames(yours.slice(0, 3).map((artist) => artist.name))}.`,
    near.length > 0 && `You'd probably get into ${listNames(near.slice(0, 3).map((artist) => artist.name))}.`,
  ].filter(Boolean);
  if (both.length === artists.length && both.length === followed.length) return null; // Their own
  return (
    <section className="hp-section tv-two">
      <h2 className="tour-title">You two</h2>
      <p className="yo-since">{says.length > 0 ? says.join(" ") : together.length > 0 ? "Different artists, but you meet in the middle." : "Two different worlds. Swap a song each and see what happens."}</p>
      {together.length > 0 && (
        <>
          <h3>Put on together:</h3>
          <ul className="tv-faces">
            {together.map(({ id, name, image }) => (
              <li key={id}>
                <img src={sameSize(image)} alt="" loading="lazy" />
                <Link className="ap-open" to={`/artistinfo?id=${id}`}><span className="line">{name}</span></Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
};

const LINKS = [
  { from: 0.6, name: "One lane", text: "The same people play most of these artists." },
  { from: 0.25, name: "A few lanes", text: "Some of these artists share fans, and some don't." },
  { from: 0, name: "All over", text: "These artists rarely share fans, so there's no box for this." },
];

const Result = ({ vibe: { name, artists }, isMe, hash }) => {
  const preview = usePreview();
  const { data, isError, refetch } = useQuery({ queryKey: ["vibe", artists.map(({ id }) => id).join()], queryFn: () => readVibe(artists) });
  const colors = useArtColors(sameSize(artists[0].image));
  const whose = isMe ? "Your vibe" : name ? `${name}'s vibe` : "Their vibe";
  const lane = data?.link != null && LINKS.find(({ from }) => data.link >= from);
  const count = data?.genres.reduce((sum, [, n]) => sum + n, 0);
  const url = `${window.location.origin}/vibe${hash}`;
  return (
    <>
      {colors && <div className="ap-glow" style={{ "--art-1": colors[0], "--art-2": colors[1] }} />}
      <div className="ap-main tv-main">
        <div className="ap-info">
          <p className="ap-kind"><span className="txtx1 is-plain">{whose}</span></p>
          <h1 className={`ap-title tv-title ${data ? "" : "is-waiting"}`} aria-live="polite">{data?.title ?? (isError ? "Couldn't read it" : "Reading…")}</h1>
          <p className="tv-from">From {listNames(artists.map((artist) => artist.name))}</p>
          {isError && <div className="ap-links"><button type="button" className="is-main" onClick={() => refetch()}><span>try again</span></button></div>}
          {data && (
            <>
              {data.genres.length > 0 && (
                <section className="tv-genres">
                  <h2>The sound:</h2>
                  <ul>
                    {data.genres.map(([genre, n], index) => (
                      <li key={genre} style={{ "--part": n / count, "--i": index }}>
                        <span>{genre}</span><i /><span>{n} of {count}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <div className="tv-facts">
                {data.era && <section><h2>The years:</h2><p><strong>{data.era.from === data.era.to ? data.era.from : `${data.era.from}–${data.era.to}`}</strong>Most of their best-known songs</p></section>}
                {lane && <section><h2>The range:</h2><p><strong>{lane.name}</strong>{lane.text}</p></section>}
              </div>
              <div className="ap-links">
                <ShareButton className="is-main" label={isMe ? "send it back" : "share this vibe"} title={isMe && name ? `${name}'s vibe` : whose} url={url} />
                <Link to={`/vibe${isMe ? "?me" : ""}`} state={{ name, artists }}><span>change the artists</span></Link>
                {!isMe && <Link to="/vibe?me"><span>what&apos;s mine?</span><Arrow /></Link>}
              </div>
            </>
          )}
        </div>
        <div className="ap-cover"><div className={`tv-art is-${artists.length}`} role="img" aria-label={listNames(artists.map((artist) => artist.name))}>{artists.map(({ id, image }) => <span key={id}>{image && <img src={image} alt="" />}</span>)}</div></div>
      </div>
      {data?.songs.length > 0 && <SongList title={`Songs for ${isMe ? "you" : name || "them"}:`} songs={data.songs} preview={preview} note={({ why }) => why} />}
      {data?.close.length > 0 && (
        <section className="hp-section yo-taste tv-close">
          <h2 className="tour-title">{isMe ? "You'd" : "They'd"} probably also like</h2>
          <CloseToYours suggested={{ shown: data.close.slice(0, PLACES), isLoading: false, canShuffle: false }} />
        </section>
      )}
      {data && !isMe && <YouTwo name={name} artists={artists} close={data.close.slice(0, TOGETHER)} />}
    </>
  );
};

// What a few artists say about the person who likes them. The artists are in the address (see vibeLink.js).
export default function TheirVibePage() {
  const { hash, state, key } = useLocation();
  const [search] = useSearchParams();
  const isMe = search.has("me");
  usePageTitle(isMe ? "What's your vibe?" : "What's their vibe?");
  const vibe = unpackVibe(hash);
  return (
    <div className="ap hp pl yo tv">
      <main>
        {hash && !vibe && <p className="yo-empty" role="alert">That link doesn&apos;t work. It may have been cut off, but you can pick the artists yourself.</p>}
        {vibe ? <Result key={hash} vibe={vibe} isMe={isMe} hash={hash} /> : <Pick key={`${isMe} ${key}`} isMe={isMe} start={state} />}
      </main>
      <Footer>
        Worked out from genres, release dates and who else fans play. The names and picks stay in the link.
      </Footer>
      <MenuBar />
    </div>
  );
}
