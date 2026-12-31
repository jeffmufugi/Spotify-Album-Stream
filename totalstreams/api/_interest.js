import { getCache } from "@vercel/functions";
import charts from "../src/charts.json" with { type: "json" };
import { ARTISTS, OTHER_NAMES, VIDEO_ARTISTS } from "../src/newsTopics.js";
import similar from "../src/similar.json" with { type: "json" };
import { matcher, simple } from "../src/words.js";

const DAY = 24 * 60 * 60; // Seconds

// How much people care about each artist right now, from 0 to 1: ListenBrainz's plays from the last month,
// and a boost for being in the charts here. Its list needs no key. Without it, the charts still count.
const PLAYS = "https://api.listenbrainz.org/1/stats/sitewide/artists?range=month&count=1000";
const FEW = Math.log(5000);
const MANY = Math.log(100000);
const plainName = (name) => simple(name).replace(/\u2010/g, "-");
const namesOf = ({ artists, artist }) => (artists?.map(({ name }) => name) ?? [artist]).map(plainName);
const hot = new Set([...charts.trending, ...charts.trendingSongs, ...charts.newReleases].flatMap(namesOf));
const popular = new Set([...charts.topAlbums, ...charts.mix, ...charts.topSongs, ...charts.streamedAlbums].flatMap(namesOf));
const listedAs = new Map(Object.entries(OTHER_NAMES).map(([name, other]) => [plainName(name), plainName(other)]));

export const getPlays = async () => {
  const saved = await getCache().get("artist-plays").catch(() => null);
  if (saved) return new Map(saved);
  try {
    const response = await fetch(PLAYS, { headers: { "User-Agent": "music-stats-site/1.0" }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`answered ${response.status}`);
    const { payload } = await response.json();
    const plays = new Map();
    for (const { artist_name: name, listen_count: count } of payload.artists) plays.set(plainName(name), (plays.get(plainName(name)) ?? 0) + count);
    await getCache().set("artist-plays", [...plays], { ttl: DAY }).catch(() => {});
    return plays;
  } catch (error) {
    console.error(`plays: ${error.message}`);
    return new Map();
  }
};
const interestInOne = (artist, plays) => {
  const names = [artist, listedAs.get(artist)].filter(Boolean);
  const count = Math.max(0, ...names.map((name) => plays.get(name) ?? 0));
  const listened = count > 0 ? Math.min(1, Math.max(0, (Math.log(count) - FEW) / (MANY - FEW))) : 0;
  const isIn = (chart) => names.some((name) => chart.has(name));
  return Math.min(1, listened + (isIn(hot) ? 0.25 : 0) + (isIn(popular) ? 0.1 : 0));
};

// The artists a headline or title names. similar.json follows the charts by itself, but only its longer names
// are safe to look for: "Future" and "Train" are also words. The longest first, so "Doja Cat" isn't "Doja".
const NOT_ARTISTS = ["Grand Theft Auto VI"];
const longer = Object.values(similar.artists).map(([name]) => name).filter((name) => /\S \S/.test(name.trim()) && name.length > 7 && !NOT_ARTISTS.includes(name));
export const findAnyArtist = matcher([...new Set([...ARTISTS, ...VIDEO_ARTISTS, ...longer])].sort((a, b) => b.length - a.length));

// How big the biggest of them is.
export const interestIn = (title, plays) => Math.max(0, ...findAnyArtist(title).map((artist) => interestInOne(artist, plays)));
