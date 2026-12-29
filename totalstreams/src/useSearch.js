import { useEffect, useState } from "react";

// Searches artists and albums as the visitor types. `found` is null until the answer to
// the current search is in.
export default function useSearch(search) {
  const query = search.trim().toLowerCase();
  const [found, setFound] = useState(null); // { query, artists, albums } of the last answer
  const [error, setError] = useState("");

  // Search once typing pauses, and drop answers to older searches.
  // Each search uses one of the monthly RapidAPI requests.
  useEffect(() => {
    setError("");
    if (query.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!response.ok) throw new Error(`Search answered ${response.status}`);
        const data = await response.json();
        setFound({
          query,
          artists: (data.artists?.items ?? []).map((item) => ({
            id: item.data.uri.split(":").pop(),
            name: item.data.profile.name,
            image: item.data.visuals?.avatarImage?.sources?.[0]?.url,
          })),
          albums: (data.albums?.items ?? []).map((item) => ({
            id: item.data.uri.split(":").pop(),
            name: item.data.name,
            artist: item.data.artists?.items?.[0]?.profile.name,
            year: item.data.date?.year,
            image: item.data.coverArt?.sources?.[0]?.url,
          })),
        });
      } catch {
        if (!controller.signal.aborted) setError("Search isn't working right now. Please try again later.");
      }
    }, 900);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return { query, found: query && !error && found?.query === query ? found : null, error };
}
