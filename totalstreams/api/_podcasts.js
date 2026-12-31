import { PODCASTS } from "../src/newsTopics.js";
import { matcher } from "../src/words.js";

// The podcast episode about the same artist as a story, for api/news.js. The episodes come from Apple's public lookup,
// which needs no key.
const MAX_DAYS = 45;
const EARLY = 45; // Letters
const NOT_ALONE = ["common", "future", "game", "logic", "offset", "pink", "queen", "train", "usher", "yes"]; // Names that are also just words

// The last weeks' episodes of the shows in src/newsTopics.js, newest first. None when Apple doesn't answer.
export const getEpisodes = async () => {
  try {
    const query = new URLSearchParams({ id: PODCASTS.join(), entity: "podcastEpisode", limit: "10", country: "US" });
    const response = await fetch(`https://itunes.apple.com/lookup?${query}`, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error(`Apple answered ${response.status}`);
    const { results } = await response.json();
    return results
      .filter(({ wrapperType, releaseDate }) => wrapperType === "podcastEpisode" && Date.now() - new Date(releaseDate) < MAX_DAYS * 86400000)
      .map((episode) => ({
        title: episode.trackName,
        show: episode.collectionName.replace(/ with Rick Rubin.*/, ""),
        published: episode.releaseDate,
        minutes: Math.round(episode.trackTimeMillis / 60000) || undefined,
        url: episode.trackViewUrl,
      }))
      .sort((a, b) => new Date(b.published) - new Date(a.published));
  } catch (error) {
    console.error(`podcasts: ${error.message}`);
    return [];
  }
};

// Adds `episode` to a story when there is one. `artists` are the ones its headline names.
export const withEpisode = (story, episodes, artists) => {
  const names = artists.filter((name) => !NOT_ALONE.includes(name));
  if (story.isSerious || names.length === 0) return story;
  const find = matcher(names);
  // Near the start, as names further on are only mentioned: "Conway on his beef, dinner with JAY-Z & more".
  const episode = episodes.find(({ title }) => !/\b(best of|recap)\b/i.test(title) && find(title.slice(0, EARLY)).length > 0);
  return episode ? { ...story, episode: { title: episode.title, show: episode.show, minutes: episode.minutes, url: episode.url } } : story;
};
