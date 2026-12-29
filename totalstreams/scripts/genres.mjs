// The genre each touring artist is filed under, from Apple's public search. Uses no RapidAPI requests.
import { simple } from "../src/words.js";

// Apple's genre names, by the filter they go under on the site. The first match counts.
const FILTERS = [
  ["Comedy", /comedy|spoken/i], // Left out of the concerts
  ["Latin", /latin|m[uú]sica|urbano|reggaeton|salsa|bachata/i],
  ["Hip-hop", /hip-hop|rap/i],
  ["R&B", /r&b|soul|funk/i],
  ["Country", /country|americana|bluegrass/i],
  ["Electronic", /electronic|dance|house|techno|dubstep/i],
  ["Rock & indie", /rock|alternative|indie|metal|punk|folk|songwriter/i],
  ["Pop", /pop/i],
];

// Set by hand, by Spotify artist ID, whatever Apple says.
const FIXED = {
  "6qxpnaukVayrQn6ViNvu9I": "Hip-hop", // BigXthaPlug
  "6pmxr66tMAePxzOLfjGNcX": "Rock & indie", // Beirut
};

const lookUp = async (artist) => {
  const query = new URLSearchParams({ term: artist, entity: "musicArtist", limit: 5 });
  const response = await fetch(`https://itunes.apple.com/search?${query}`, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Apple answered ${response.status}`);
  const { results } = await response.json();
  const genre = results.find(({ artistName }) => simple(artistName) === simple(artist))?.primaryGenreName;
  return FILTERS.find(([, names]) => names.test(genre ?? ""))?.[0];
};

// Adds `genre` to each artist, asking Apple only about the ones not in `before`. Whoever can't be
// found goes without, and is tried again next time.
export const addGenres = async (artists, before) => {
  const genres = new Map([...before.filter(({ genre }) => genre).map(({ artistId, genre }) => [artistId, genre]), ...Object.entries(FIXED)]);
  const waiting = [...new Map(artists.map((entry) => [entry.artistId, entry])).values()].filter(
    ({ artistId }) => !genres.has(artistId)
  );
  const pause = waiting.length > 5 ? 4000 : 0; // Apple refuses more than about 20 a minute
  for (const next of waiting) {
    try {
      genres.set(next.artistId, await lookUp(next.artist));
    } catch (error) {
      console.warn(`${next.artist}'s genre: ${error.message}`);
    }
    if (pause) await new Promise((done) => setTimeout(done, pause));
  }
  return artists.map((entry) => ({ ...entry, genre: genres.get(entry.artistId) }));
};
