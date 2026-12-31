import { useEffect, useState } from "react";

const answers = new Map(); // By search, so going back to one is instant and uses no request
const KINDS = { artist: "artists", album: "albums", track: "songs" };

// Searches artists, albums and songs as the visitor types. `found` is null until the answer to
// the current search is in.
export default function useSearch(search) {
  const query = search.trim().toLowerCase();
  const [, setAnswered] = useState(null); // The last search that got its answer, to show it
  const [error, setError] = useState("");

  // Search once typing pauses, and drop answers to older searches.
  // Each search uses one of the monthly RapidAPI requests.
  useEffect(() => {
    setError("");
    if (query.length < 2 || answers.has(query)) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!response.ok) throw new Error(`Search answered ${response.status}`);
        const data = await response.json();
        answers.set(query, {
          best: KINDS[data.topResults?.items?.[0]?.data?.uri?.split(":")[1]], // what the closest match is
          artists: (data.artists?.items ?? []).map((item) => ({
            id: item.data.uri.split(":").pop(),
            name: item.data.profile.name,
            image: item.data.visuals?.avatarImage?.sources?.[0]?.url,
          })),
          albums: (data.albums?.items ?? []).map((item) => ({
            id: item.data.uri.split(":").pop(),
            name: item.data.name,
            artist: item.data.artists?.items?.[0]?.profile.name,
            artistId: item.data.artists?.items?.[0]?.uri?.split(":").pop(),
            year: item.data.date?.year,
            image: item.data.coverArt?.sources?.[0]?.url,
          })),
          // Spotify's come without their streams. Others can come without an album (see api/_freeArtist.js).
          songs: (data.tracks?.items ?? []).map(({ data: track }) => ({
            id: track.id,
            name: track.name,
            artist: track.artists?.items?.[0]?.profile.name,
            artistId: track.artists?.items?.[0]?.uri?.split(":").pop(),
            albumId: track.albumOfTrack.id,
            streams: Number(track.playcount) || undefined,
            image: track.albumOfTrack.coverArt?.sources?.[0]?.url,
          })),
        });
        setAnswered(query);
      } catch {
        if (!controller.signal.aborted) setError("Search isn't working right now. Please try again later.");
      }
    }, 900);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return { query, found: (!error && answers.get(query)) || null, error };
}
