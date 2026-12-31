import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import { before, mix, topSongs, trendingSongs } from "./charts.json";
import { movesOf } from "./chartMoves";
import { introduce } from "./recentPlays";
import { toSong } from "./songPool";
import TopSongs from "./TopSongs";
import useDaily from "./useDaily";
import useNear from "./useNear";

const WEEK = "This week";
const PLACES = { Global: "global", US: "us" };
const known = new Map([...mix, ...topSongs, ...trendingSongs].map((song) => [song.id, song]));
const weekMoves = movesOf(trendingSongs.map(({ id }) => id), before?.songs);
const dayLabel = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

const fetchPlaces = async () => {
  const { places } = await getJson("/api/places");
  for (const place of Object.values(places)) {
    // A song's own total and album, when the weekly charts have them.
    place.songs = place.songs.map((song) => ({ ...song, streams: known.get(song.id)?.streams ?? 0, albumId: known.get(song.id)?.albumId }));
    introduce(place.songs.map(toSong));
  }
  return places;
};

// The week's trending songs, and Spotify's top songs of the latest day.
export default function TrendingSongs({ knownAlbums, preview }) {
  const [near, isNear] = useNear("trending-songs");
  const daily = useDaily();
  const [chosen, setChosen] = useState(WEEK);
  const { data, isError } = useQuery({ queryKey: ["places"], queryFn: fetchPlaces, enabled: isNear, staleTime: 60 * 60 * 1000, retry: 1 });
  const place = data?.[PLACES[chosen]];
  const moves = useMemo(() => (place ? new Map(place.songs.map(({ id, move }) => [id, move])) : weekMoves), [place]);
  const tabs = [WEEK, ...Object.keys(PLACES).filter((name) => data?.[PLACES[name]])];

  return (
    <div ref={near}>
      <TopSongs
        title="Trending songs:"
        hint={place && `Spotify streams on ${dayLabel(place.date)}${chosen === "US" ? " in the US" : ""} · 30-second previews from Apple Music`}
        songs={place?.songs ?? trendingSongs}
        knownAlbums={knownAlbums}
        preview={preview}
        daily={place ? undefined : daily}
        moves={moves}
      >
        {!isError && <div className="hp-genres" role="group" aria-label="Chart">
          {tabs.length > 1 && tabs.map((name) => (
            <button key={name} type="button" aria-pressed={name === (place ? chosen : WEEK)} onClick={() => setChosen(name)}>
              {name}
            </button>
          ))}
        </div>}
      </TopSongs>
    </div>
  );
}
