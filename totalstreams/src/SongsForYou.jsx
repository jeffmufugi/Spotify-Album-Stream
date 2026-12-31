import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { songKey } from "./appleMusic";
import { mix, topSongs, trendingSongs } from "./charts.json";
import { findSongs, findYears } from "./feed";
import ShuffleButton from "./ShuffleButton";
import SongList from "./SongList";
import { toSong } from "./songPool";

const SIZE = 10;
const MOST_ARTISTS = 12;
const popular = [...new Map([...topSongs, ...trendingSongs, ...mix].map((song) => [song.id, song])).values()];
const titleOf = ({ name, artist }) => `${songKey(name)} ${artist}`; // Some songs are out more than once

// "3B+" or "850M+", rounded down so the plus is always true.
const inShort = (streams) => {
  const [size, unit] = [[1e9, "B"], [1e6, "M"], [1e3, "K"]].find(([size]) => streams >= size) ?? [1, ""];
  return `${Math.floor(streams / size)}${unit}+`;
};
const Note = ({ streams, year }) => (
  <>
    {streams > 0 && `${inShort(streams)} `}
    {year && <span className="yo-year">{year}</span>}
  </>
);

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
        {songs.length > SIZE && <ShuffleButton onClick={shuffle} />}
      </div>
      <div key={turns} className={turns > 0 ? "yo-dealt" : undefined}>
        <SongList songs={hand.shown} preview={preview} note={Note} />
      </div>
      <p className="yo-hint">30-second previews provided courtesy of iTunes</p>
    </>
  );
};

// Random songs by the artists the visitor follows that they haven't saved. Apple's free lookup knows far
// more of them than the charts here, which add the streams of the biggest ones. Each shows its year too.
export default function SongsForYou({ artists, saved, preview }) {
  const known = artists.slice(0, MOST_ARTISTS);
  const key = known.map(({ id }) => id).sort().join();
  const ids = new Set(artists.map(({ id }) => id));
  const { data, isLoading } = useQuery({
    queryKey: ["yourSongs", key],
    queryFn: async () => {
      const big = popular.filter(({ artistId }) => ids.has(artistId)).map(toSong);
      const [songs, years] = await Promise.all([findSongs(known).catch(() => []), findYears(big).catch(() => ({}))]);
      return [...big.map((song) => ({ ...song, year: years[song.preview] })), ...songs];
    },
    staleTime: Infinity,
    retry: false,
  });
  // As it was when the songs came in, so saving one doesn't take it out from under their finger.
  const [ready, setReady] = useState(null); // { key, songs }
  if (!isLoading && ready?.key !== key) {
    const skip = new Set(saved.map(titleOf));
    const songs = [];
    for (const song of data ?? []) {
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
