import { ARTISTS, MUSIC_PODCASTS, PODCASTS, VIDEO_ARTISTS } from "../src/newsTopics.js";
import { matcher } from "../src/words.js";
import { videoFor } from "./_episodes.js";

// Vercel function behind /api/podcasts: the newest episode about music of each show in src/newsTopics.js,
// from Apple's public lookup, which needs no key. Talk shows also cover politics and sports, so theirs have to name an artist.
const MAX_DAYS = 45;
const findArtists = matcher([...ARTISTS, ...VIDEO_ARTISTS]);
const isAboutMusic = ({ title, url }) => MUSIC_PODCASTS.includes(showId(url)) || findArtists(title).length > 0;

export default async function handler(req, res) {
  if (Object.keys(req.query).length > 0) return res.status(400).json({ error: "No parameters expected" });

  try {
    const query = new URLSearchParams({ id: PODCASTS.join(), entity: "podcastEpisode", limit: "10", country: "US" });
    const response = await fetch(`https://itunes.apple.com/lookup?${query}`, { signal: AbortSignal.timeout(9000) });
    if (!response.ok) throw new Error(`Apple answered ${response.status}`);
    const { results } = await response.json();

    const covers = new Map(
      results.filter(({ wrapperType }) => wrapperType === "track").map((show) => [show.collectionId, show.artworkUrl600])
    );
    const recent = results
      .filter(({ wrapperType, releaseDate }) => wrapperType === "podcastEpisode" && Date.now() - new Date(releaseDate) < MAX_DAYS * 86400000)
      .map((episode) => ({
        id: String(episode.trackId),
        source: "podcast",
        title: episode.trackName,
        show: episode.collectionName.replace(/ with Rick Rubin.*/, ""),
        published: episode.releaseDate,
        minutes: Math.round(episode.trackTimeMillis / 60000) || undefined,
        // The show's own cover: episode pictures are often plain screenshots.
        image: (covers.get(episode.collectionId) ?? episode.artworkUrl600).replace(/[^/]+$/, "800x800bb.webp"),
        url: episode.trackViewUrl,
      }))
      .sort((a, b) => new Date(b.published) - new Date(a.published));
    const newest = recent
      .filter(isAboutMusic)
      .filter((episode, index, all) => all.findIndex(({ show }) => show === episode.show) === index) // Newest of each
      .sort((a, b) => PODCASTS.indexOf(showId(a.url)) - PODCASTS.indexOf(showId(b.url)));
    if (newest.length === 0) throw new Error("no recent episodes");
    const episodes = await Promise.all(
      newest.map(async (episode) => ({ ...episode, video: await videoFor(showId(episode.url), recent.filter(({ show }) => show === episode.show)) }))
    );

    res.setHeader("Cache-Control", "public, max-age=600, s-maxage=10800, stale-while-revalidate=86400");
    return res.status(200).json({ episodes });
  } catch (error) {
    console.error(`podcasts: ${error.message}`);
    return res.status(502).json({ error: "Failed to fetch podcasts" });
  }
}

const showId = (url) => Number(url.match(/\/id(\d+)/)?.[1]);
