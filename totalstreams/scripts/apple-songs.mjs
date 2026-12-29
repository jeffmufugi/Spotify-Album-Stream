// Adds an Apple Music link and 30-second preview to each song, so home page visits don't have to
// look them up. Songs that can't be checked keep what `before` had. Uses no RapidAPI requests.
import { fetchAppleSongs } from "../src/appleMusic.js";

export const addAppleSongs = async (songs, before = []) => {
  const found = new Map(before.filter(({ apple }) => apple).map(({ id, apple }) => [id, apple]));
  for (const artist of new Set(songs.map((song) => song.artist).filter(Boolean))) {
    const tracks = songs.filter((song) => song.artist === artist);
    try {
      const matches = await fetchAppleSongs({ artist, tracks });
      matches.forEach((match, index) => match && found.set(tracks[index].id, { url: match.url, preview: match.preview }));
    } catch (error) {
      console.warn(`Apple Music, ${artist}: ${error.message}`);
    }
  }
  return songs.map((song) => ({ ...song, apple: found.get(song.id) }));
};
