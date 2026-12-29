import { getCache } from "@vercel/functions";
import { MUSIC_VIDEO_COUNTRIES, MUSIC_VIDEO_GENRES } from "../src/newsTopics.js";
import { simple } from "../src/words.js";
import { addArtists } from "./_artists.js";

// Vercel function behind /api/musicvideos: the most played recent music videos on Apple Music by
// genre, from Apple's public charts. It needs no key.
const MAX_DAYS = 3 * 365;
const PER_GENRE = 16;
const PER_ARTIST = 2;
const FEWEST = 5; // A genre with less than this isn't worth a filter
const FILTERS = ["Hip-hop", "R&B", "Pop", "Latin", "Afrobeats", "K-pop"]; // In this order
const NOT_VIDEOS = /\b(radio|episode|dj mix)\b|soulection/i; // Shows that chart as videos
const OWN_SCRIPT = /[\u3040-\u30ff\uac00-\ud7af]/; // Korean and Japanese listings, often a repeat of an English one
const KEEP = 14 * 24 * 60 * 60; // Seconds
const FRESH = 12 * 60 * 60 * 1000;

const askApple = async (country) => {
  const url = `https://rss.marketingtools.apple.com/api/v2/${country}/music/most-played/100/music-videos.json`;
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Apple answered ${response.status}`);
  const { results } = (await response.json()).feed;
  if (results.length === 0) throw new Error("Apple sent an empty chart");
  return results;
};

// Apple refuses Vercel after about six charts in a row. So each chart is saved, the ones missing
// or saved longest ago are asked for first, and the rest wait for the next visit.
const fetchCharts = async () => {
  const cache = getCache();
  const answers = await Promise.all(
    MUSIC_VIDEO_COUNTRIES.map(async (country) => {
      const saved = await cache.get(`musicvideos-chart-${country}`).catch(() => null);
      return { country, chart: saved?.chart ?? [], at: saved?.at ?? 0 };
    })
  );
  const isOld = ({ at }) => Date.now() - at > FRESH;
  const waiting = answers.filter(isOld).sort((a, b) => a.at - b.at);
  let refused = 0;
  const work = async () => {
    while (waiting.length > 0 && refused < 2) {
      const answer = waiting.shift();
      const key = `musicvideos-chart-${answer.country}`;
      try {
        Object.assign(answer, { chart: await askApple(answer.country), at: Date.now() });
        await cache
          .set(key, { chart: answer.chart, at: answer.at }, { ttl: KEEP })
          .catch((error) => console.error(`${key}: ${error.message}`));
      } catch (error) {
        refused++;
        console.error(`${key}: ${error.message}`);
      }
    }
  };
  await Promise.all([work(), work(), work()]);
  return { charts: answers.map(({ chart }) => chart), isComplete: !answers.some(isOld) };
};

const leadOf = ({ artist }) => simple(artist).split(/,| & /)[0];

// The best few, without one artist taking over or the same song twice.
const pick = (videos, perArtist) => {
  const artists = {};
  const songs = new Set();
  return videos
    .filter((video) => {
      const lead = leadOf(video);
      const song = `${lead} ${simple(video.name).replace(/[([].*/, "").trim()}`;
      if (artists[lead] >= perArtist || songs.has(song)) return false;
      artists[lead] = (artists[lead] ?? 0) + 1;
      songs.add(song);
      return true;
    })
    .slice(0, PER_GENRE);
};

const groupVideos = (charts) => {
  const found = new Map();
  for (const chart of charts) {
    chart.forEach((video, place) => {
      const before = found.get(video.id);
      // Keeps the first country's link and names, which are in English.
      found.set(video.id, { ...(before ?? video), points: (before?.points ?? 0) + chart.length - place });
    });
  }
  const videos = [...found.values()]
    .filter(({ name, artistName, releaseDate, artworkUrl100, url }) => {
      const days = (Date.now() - new Date(releaseDate)) / 86400000;
      return artworkUrl100 && url && days >= 0 && days < MAX_DAYS && !NOT_VIDEOS.test(name) && !OWN_SCRIPT.test(name + artistName);
    })
    .sort((a, b) => b.points - a.points)
    .map(({ id, name, artistName, artistId, artistUrl, releaseDate, url, artworkUrl100, genres }) => {
      const labels = (genres ?? []).map(({ name }) => name).join(" / ");
      return {
        id,
        source: "apple",
        name,
        artist: artistName,
        appleArtist: artistId ?? artistUrl?.match(/(\d+)$/)?.[1],
        title: name.includes(artistName) ? name : `${artistName}: ${name}`,
        show: MUSIC_VIDEO_GENRES.find(({ match }) => match.test(labels))?.name,
        published: releaseDate,
        image: artworkUrl100.replace(/[^/]+$/, "1600x900mv.webp"),
        url,
      };
    })
    .filter(({ show }) => show);
  const groups = FILTERS.map((name) => ({ name, videos: pick(videos.filter(({ show }) => show === name), PER_ARTIST) }));
  return [{ name: "All", videos: pick(videos, 1) }, ...groups].filter((group) => group.videos.length >= FEWEST);
};

const linkArtists = async (genres) => {
  const videos = [...new Map(genres.flatMap(({ videos }) => videos).map((video) => [video.id, video])).values()];
  const linked = new Map((await addArtists(videos, "artists-videos")).map(({ appleArtist, ...video }) => [video.id, video]));
  return genres.map(({ name, videos }) => ({ name, videos: videos.map(({ id }) => linked.get(id)) }));
};

export default async function handler(req, res) {
  if (Object.keys(req.query).length > 0) return res.status(400).json({ error: "No parameters expected" });

  const { charts, isComplete } = await fetchCharts();
  const genres = await linkArtists(groupVideos(charts));
  if (genres.length === 0) return res.status(502).json({ error: "Failed to fetch music videos" });

  // The charts change once a day. Ask again sooner when some were missing.
  res.setHeader("Cache-Control", `public, max-age=1800, s-maxage=${isComplete ? 21600 : 60}, stale-while-revalidate=86400`);
  return res.status(200).json({ genres });
}
