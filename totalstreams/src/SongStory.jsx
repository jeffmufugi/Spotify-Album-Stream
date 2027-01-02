import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AddButton from "./AddButton";
import { getJson } from "./api";
import { getResults } from "./appleMusic";
import Arrow from "./Arrow";
import ArtistLinks from "./ArtistLinks";
import PlayMark from "./PlayMark";
import { EpisodePlayer, useEpisode } from "./Episode";
import { introduce } from "./recentPlays";
import Ruler from "./Ruler";
import { pickSongs } from "./songOfDay";
import useFlick from "./useFlick";
import useFollow from "./useFollow";
import useNear from "./useNear";
import useRested from "./useRested";
import "./SongStory.css";

// With their covers and previews, from one free lookup at Apple. The ones it doesn't have are left out.
const fetchSongs = async () => {
  const picked = pickSongs(await getJson("/songstories.json"), Infinity);
  const results = await getResults("lookup", { id: picked.map(({ apple }) => apple).join(",") });
  return picked.flatMap((song) => {
    const found = results.find(({ trackId }) => String(trackId) === song.apple);
    if (!found?.artworkUrl100 || !found.previewUrl) return [];
    return [{
      ...song,
      id: `apple-${song.apple}`,
      image: found.artworkUrl100.replace(/[^/]+$/, "300x300bb.webp"),
      cover: found.artworkUrl100.replace(/[^/]+$/, "1000x1000bb.webp"),
      album: found.collectionName,
      year: String(song.year),
      streams: 0, // Apple doesn't say
      apple: found.trackViewUrl,
      preview: found.previewUrl,
    }];
  });
};

// A podcast's whole episode about the song, for the ones that have one. Its player opens under the buttons.
const FullStory = ({ episode, children }) => {
  const { isOpen, toggle } = useEpisode(true, episode?.url);
  return (
    <>
      <div className="ap-links">
        {children}
        {episode && <button type="button" aria-expanded={isOpen} onClick={toggle}><span>{isOpen ? "close" : "hear the full story"}</span></button>}
      </div>
      {isOpen && <EpisodePlayer episode={episode} />}
    </>
  );
};

// Songs and what was going on in someone's life when they were made, to read while they play. Today's comes first, and the slider goes through
// all the others.
export default function SongStory({ preview }) {
  const [near, isNear] = useNear("song-story");
  const today = new Date().toLocaleDateString("en-CA");
  const { data: songs = [] } = useQuery({ queryKey: ["songStories", today], queryFn: fetchSongs, enabled: isNear, staleTime: Infinity, retry: 1 });
  const [chosen, setChosen] = useState(null);
  useEffect(() => introduce(songs), [songs]);
  const song = songs.find(({ id }) => id === chosen) ?? songs[0];
  const flick = useFlick(songs, song, ({ id }) => setChosen(id));
  const rested = useRested(song?.id);
  useFollow({ song, songs, preview, onNext: (next) => setChosen(songs.find((one) => one.preview === next.preview).id) });
  const at = songs.indexOf(song);
  useEffect(() => {
    if (songs.length === 0) return;
    const timer = setTimeout(() => {
      for (let step = -4; step <= 8; step += 1) new Image().src = songs[(at + step + songs.length) % songs.length].image;
    }, 150);
    return () => clearTimeout(timer);
  }, [songs, at]);
  if (!song) return <div ref={near} />;

  const isPlaying = song.preview === preview.url;
  return (
    <section className="hp-section np-section ap-tracks hp-songs ss">
      <div className="np-top"><h2 data-nav="The song">Why this song exists</h2></div>
      <div className="rz-pair ss-body">
          <button type="button" className="ss-cover" aria-label={`${isPlaying ? "Pause" : "Play"} ${song.name}`} onClick={() => preview.from(songs).toggle(song.preview)} {...flick}>
            <img src={rested === song.id ? song.cover : song.image} style={{ backgroundImage: `url("${song.image}")` }} alt="" />
          </button>
          <Ruler count={songs.length} index={at} onPick={(index) => setChosen(songs[index].id)} name="Song" label={(index) => (index === 0 ? "today's song" : `${index + 1} of ${songs.length}`)} loops />
          <div className="ss-text">
            <p className="ap-kind"><span className="txtx1 is-plain">{song.theme}</span></p>
            <h3 className="ss-name">{song.name}</h3>
            <p><ArtistLinks name={song.artist} /> · {song.year}</p>
            <div className="ss-stories">{songs.map((item) => <p key={item.id} className={`ss-story ${item === song ? "is-on" : ""}`}>{item.story}</p>)}</div>
            <FullStory episode={song.hear}>
              <button type="button" className="is-main" onClick={() => preview.from(songs).toggle(song.preview)}>
                <PlayMark isPlaying={isPlaying} /> <span>{isPlaying ? "pause" : "play it"}</span>
              </button>
              <AddButton key={song.id} song={song} label />
              <a href={song.source} target="_blank" rel="noreferrer"><span>read more</span> <Arrow /></a>
            </FullStory>
          </div>
      </div>
    </section>
  );
}
