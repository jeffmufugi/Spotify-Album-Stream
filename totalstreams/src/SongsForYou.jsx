import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { songKey } from "./appleMusic";
import { mix, topSongs, trendingSongs } from "./charts.json";
import { findSongs } from "./feed";
import SongList from "./SongList";
import { toSong } from "./songPool";

const SIZE = 10;
const MOST_ARTISTS = 12;
const popular = [...new Map([...topSongs, ...trendingSongs, ...mix].map((song) => [song.id, song])).values()];
const titleOf = ({ name, artist }) => `${songKey(name)} ${artist}`; // Some songs are out more than once

const shuffled = (items) => {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

// Every song by the artists in a random order, taking turns between the artists.
const makeDeck = (songs) => {
  const byArtist = [...new Set(songs.map(({ artistId }) => artistId))].map((id) => shuffled(songs.filter(({ artistId }) => artistId === id)));
  const deck = [];
  for (let round = 0; byArtist.some((list) => round < list.length); round += 1) deck.push(...shuffled(byArtist.flatMap((list) => list[round] ?? [])));
  return deck;
};

// The next few off the deck, which starts over in a new order once there are too few left.
const deal = ({ songs, deck }) => {
  const next = deck.length >= Math.min(SIZE, songs.length) ? deck : makeDeck(songs);
  return { songs, deck: next.slice(SIZE), shown: next.slice(0, SIZE) };
};

const Songs = ({ songs, preview }) => {
  const [hand, setHand] = useState(() => deal({ songs, deck: [] }));
  const [turns, setTurns] = useState(0);
  const shuffle = () => {
    if (preview.url && hand.shown.some((song) => song.preview === preview.url)) preview.toggle(preview.url);
    setHand(deal);
    setTurns(turns + 1);
  };
  return (
    <>
      <div className="hp-heading">
        <h2 className="tour-title">Songs for you</h2>
        {songs.length > SIZE && (
          <button type="button" className="yo-shuffle" onClick={shuffle}>
            <svg viewBox="0 0 16 16" aria-hidden="true" style={{ rotate: `${turns * 180}deg` }}>
              <path d="M1.5 4.5h2.6c1 0 1.9.5 2.4 1.3l2.9 4.4c.5.8 1.4 1.3 2.4 1.3h2.7M1.5 11.5h2.6c1 0 1.9-.5 2.4-1.3M9.4 5.8c.5-.8 1.4-1.3 2.4-1.3h2.7M12.5 2.5l2 2-2 2M12.5 9.5l2 2-2 2" />
            </svg>
            shuffle
          </button>
        )}
      </div>
      <div key={turns} className={turns > 0 ? "yo-dealt" : undefined}>
        <SongList songs={hand.shown} preview={preview} note={({ streams, year }) => (streams ? streams.toLocaleString("en-US") : <span className="yo-year">{year}</span>)} />
      </div>
      <p className="yo-hint">30-second previews from Apple Music</p>
    </>
  );
};

// Random songs by the artists the visitor follows that they haven't saved. Apple's free lookup knows far
// more of them than the charts here, which add the streams of the biggest ones.
export default function SongsForYou({ artists, saved, preview }) {
  const known = artists.slice(0, MOST_ARTISTS);
  const key = known.map(({ id }) => id).sort().join();
  const { data, isLoading } = useQuery({
    queryKey: ["yourSongs", key],
    queryFn: () => findSongs(known),
    staleTime: Infinity,
    retry: false,
  });
  // As it was when the songs came in, so saving one doesn't take it out from under their finger.
  const [ready, setReady] = useState(null); // { key, songs }
  if (!isLoading && ready?.key !== key) {
    const skip = new Set(saved.map(titleOf));
    const ids = new Set(artists.map(({ id }) => id));
    const songs = [];
    for (const song of [...popular.filter(({ artistId }) => ids.has(artistId)).map(toSong), ...(data ?? [])]) {
      if (skip.has(titleOf(song))) continue;
      skip.add(titleOf(song));
      songs.push(song);
    }
    setReady({ key, songs });
  }

  if (ready?.key === key && ready.songs.length === 0) return null;
  return (
    <section className="hp-section yo-songs">
      {ready?.key === key ? (
        <Songs key={key} songs={ready.songs} preview={preview} />
      ) : (
        <>
          <h2 className="tour-title">Songs for you</h2>
          <p className="yo-since" role="status">Finding songs…</p>
        </>
      )}
    </section>
  );
}
