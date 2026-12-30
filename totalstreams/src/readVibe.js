import { songKey } from "./appleMusic";
import { findSongs } from "./feed";
import { familyOf } from "./genreNames";
import { introduce } from "./recentPlays";
import { findSimilar, listFor } from "./similarArtists";

// What a few artists say about whoever likes them: the kinds of music, the years, how much the artists have
// in common, and who else and what to play. It only uses what's known (Apple's genres and dates, and who gets
// played by the same people), so it never guesses at moods. No RapidAPI requests.
const CLOSE = 24;
const PLAYED = 6; // Of the close ones, who songs come from
const PER_ARTIST = 12; // Apple lists the best known first
const TOP = 4;
const IN_COMMON = 3; // Artists on both lists that make two artists alike

const most = (items) => {
  const counts = new Map();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
};

const small = (genre) => (genre === "R&B" || genre === "K-Pop" ? genre : genre.toLowerCase());

// The headline, from [[genre, artists]] with the most first.
export const nameOf = (genres) => {
  const all = genres.reduce((sum, [, count]) => sum + count, 0);
  if (all === 0) return "Hard to pin down";
  const [[first, top], second] = genres;
  if (!second) return `${first}, all the way`;
  if (genres.length === 3 && all === 3) return `${first}, ${small(second[0])} and ${small(genres[2][0])}`;
  if (top / all >= 0.6) return `${first} at heart`;
  if ((top + second[1]) / all < 0.6) return "A bit of everything";
  return top === second[1] && genres.length === 2 ? `Half ${small(first)}, half ${small(second[0])}` : `${first} meets ${small(second[0])}`;
};

const decade = (year) => `${Math.floor(year / 10) * 10}s`;
const eraOf = (years) => {
  if (years.length < 5) return null;
  const sorted = [...years].sort((a, b) => a - b);
  const at = (part) => sorted[Math.floor((sorted.length - 1) * part)];
  const [from, to] = [decade(at(0.2)), decade(at(0.8))];
  return { from, to, text: from === to ? `the ${from}` : `the ${from} to the ${to}` };
};

// How many pairs of them are played by the same people, from 0 to 1. Null when too little is known.
const linkOf = (artists, lists) => {
  const known = artists.map(({ id }, index) => ({ id, list: new Set(lists[index]) })).filter(({ list }) => list.size > 0);
  let pairs = 0;
  let alike = 0;
  known.forEach((a, index) =>
    known.slice(index + 1).forEach((b) => {
      pairs += 1;
      if (a.list.has(b.id) || b.list.has(a.id) || [...a.list].filter((id) => b.list.has(id)).length >= IN_COMMON) alike += 1;
    })
  );
  return pairs < 3 ? null : alike / pairs;
};

const pickSong = (songs, id) => {
  const best = [...new Map(songs.filter(({ artistId }) => artistId === id).reverse().map((song) => [songKey(song.name), song])).values()].reverse().slice(0, TOP);
  return best[Math.floor(Math.random() * best.length)];
};

export default async function readVibe(artists) {
  const saved = (await import("./similar.json")).default;
  const [lists, close] = await Promise.all([
    Promise.all(artists.map(({ id }) => listFor(id, saved).then((list) => list.map((artist) => artist.id), () => []))),
    findSimilar(artists, CLOSE),
  ]);
  const [own, others] = await Promise.all([findSongs(artists, PER_ARTIST), findSongs(close.slice(0, PLAYED), PER_ARTIST).catch(() => [])]);

  const of = (id) => own.filter(({ artistId }) => artistId === id);
  const genres = most(artists.flatMap(({ id }) => {
    const [genre] = most(of(id).map((song) => familyOf(song.genre) ?? song.genre).filter(Boolean));
    return genre ? [genre[0]] : [];
  }));
  const years = artists.flatMap(({ id }) => of(id).slice(0, PER_ARTIST).map(({ year }) => Number(year)).filter(Boolean));

  // One from each artist they like, with one by someone close after it.
  const theirs = artists.map(({ id }) => pickSong(own, id)).filter(Boolean).map((song) => ({ ...song, why: "a pick" }));
  const next = close.slice(0, PLAYED).map(({ id, like }) => ({ ...pickSong(others, id), why: `like ${like[0]}` })).filter(({ id }) => id);
  const songs = Array.from({ length: Math.max(theirs.length, next.length) }, (_, index) => [theirs[index], next[index]]).flat().filter(Boolean);
  introduce(songs);
  return { title: nameOf(genres), genres, era: eraOf(years), link: linkOf(artists, lists), close, songs };
}
