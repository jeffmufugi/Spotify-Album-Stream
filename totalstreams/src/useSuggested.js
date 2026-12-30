import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { lastSeen, markSeen } from "./seenArtists";
import { findSimilar } from "./similarArtists";

export const PLACES = 6;
const FAMILIAR_PLACE = 3; // One name they likely know, and the rest to discover
const POOL = 200;

let onShow = []; // The IDs on show, in order. Kept while they look around the site, and new on their next visit.

// Fills the empty places (null) with the artists the visitor hasn't seen in the longest, the closest first.
const fill = (places, all, avoid = []) => {
  const used = new Set([...places, ...avoid]);
  const waiting = all.filter(({ id }) => !used.has(id)).sort((a, b) => lastSeen(a.id) - lastSeen(b.id)); // Keeps the order of equals
  const take = (isFamiliar) => {
    const index = waiting.findIndex((artist) => artist.isFamiliar === isFamiliar);
    return waiting.splice(Math.max(index, 0), 1)[0]?.id ?? null;
  };
  return places.map((id, place) => id ?? take(place === FAMILIAR_PLACE));
};

// Artists close to the ones the visitor follows, a few at a time. `skip` swaps one of them and `shuffle` all.
export default function useSuggested(followed) {
  const key = followed.map(({ id }) => id).sort().join();
  const { data, isLoading } = useQuery({
    queryKey: ["similar", key],
    queryFn: () => findSimilar(followed, POOL),
    staleTime: Infinity,
    placeholderData: (before) => before,
  });
  const [places, setPlaces] = useState(onShow);

  const ids = new Set(followed.map(({ id }) => id));
  const all = (data ?? []).filter(({ id }) => !ids.has(id));
  const byId = new Map(all.map((artist) => [artist.id, artist]));
  // Following one, or someone new, leaves places to fill.
  const wanted = Math.min(PLACES, all.length);
  const kept = Array.from({ length: wanted }, (_, place) => (byId.has(places[place]) ? places[place] : null));
  if (data && (kept.includes(null) || places.length !== wanted)) setPlaces(fill(kept, all));

  const shown = places.map((id) => byId.get(id)).filter(Boolean);
  const current = shown.map(({ id }) => id).join();
  useEffect(() => {
    if (!current) return;
    onShow = current.split(",");
    markSeen(onShow);
  }, [current]);

  // The next ones' photos, so they're there right away.
  const canShuffle = all.length > PLACES;
  const upNext = canShuffle ? fill(Array(wanted).fill(null), all, places).map((id) => byId.get(id)?.image).filter(Boolean).join() : "";
  useEffect(() => {
    for (const image of upNext ? upNext.split(",") : []) new Image().src = image;
  }, [upNext]);

  return {
    shown,
    isLoading,
    canShuffle,
    skip: (id) => {
      const [next] = fill([null], all, places);
      if (!next) return;
      markSeen([id]);
      setPlaces(places.map((other) => (other === id ? next : other)));
    },
    shuffle: () => {
      const next = fill(Array(wanted).fill(null), all, places).filter(Boolean);
      setPlaces([...next, ...places.filter((id) => !next.includes(id))].slice(0, wanted)); // Few left: some stay
    },
  };
}
