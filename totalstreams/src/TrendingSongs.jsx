import { useMemo, useState } from "react";
import { before, trendingSongs } from "./charts.json";
import { movesOf } from "./chartMoves";
import TopSongs from "./TopSongs";
import useDaily from "./useDaily";
import useNear from "./useNear";
import usePlaces, { dayLabel } from "./usePlaces";

const WEEK = "This week";
const PLACES = { Global: "global", US: "us" };
const weekMoves = movesOf(trendingSongs.map(({ id }) => id), before?.songs);

// The week's trending songs, and Spotify's top songs of the latest day.
export default function TrendingSongs({ knownAlbums, preview }) {
  const [near, isNear] = useNear("trending-songs");
  const daily = useDaily();
  const [chosen, setChosen] = useState(WEEK);
  const { data, isError } = usePlaces(isNear);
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
