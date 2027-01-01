import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AddButton from "./AddButton";
import { getJson } from "./api";
import { getResults } from "./appleMusic";
import Arrow from "./Arrow";
import ArtistLinks from "./ArtistLinks";
import Place from "./Place";
import PlayMark from "./PlayMark";
import { EpisodePlayer, useEpisode } from "./Episode";
import { introduce } from "./recentPlays";
import { pickSongs } from "./songOfDay";
import useFlick from "./useFlick";
import useNear from "./useNear";
import "./Race.css";
import "./SongStory.css";

const SHOWN = 5; // Today's and the days before

// With their covers and previews, from one free lookup at Apple. The ones it doesn't have are left out.
const fetchSongs = async () => {
  const picked = pickSongs(await getJson("/songstories.json"), SHOWN);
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

// One song a day and what was going on in someone's life when it was made, to read while it plays. The days before
// are beside it, and open in its place. On phones a finger flicks through them.
export default function SongStory({ preview }) {
  const [near, isNear] = useNear("song-story");
  const today = new Date().toLocaleDateString("en-CA");
  const { data: songs = [] } = useQuery({ queryKey: ["songStories", today], queryFn: fetchSongs, enabled: isNear, staleTime: Infinity, retry: 1 });
  const [chosen, setChosen] = useState(null);
  useEffect(() => introduce(songs), [songs]);
  const song = songs.find(({ id }) => id === chosen) ?? songs[0];
  const flick = useFlick(songs, song, ({ id }) => setChosen(id));
  if (!song) return <div ref={near} />;

  const isPlaying = song.preview === preview.url;
  return (
    <section className="hp-section np-section ap-tracks hp-songs ms ss">
      <div className="np-top"><h2 data-nav="The song">Why this song exists</h2></div>
      <div className="ms-body">
        <div className="ms-lead" aria-live="polite" {...flick}>
          <div className="ms-cover">
            {songs.map((item) => <img key={item.id} className={item === song ? "is-on" : undefined} src={item.cover} alt="" loading="lazy" />)}
            <Place count={songs.length} index={songs.indexOf(song)} />
          </div>
          <div className="ms-text">
            <p className="ap-kind"><span className="txtx1 is-plain">{song.theme}</span></p>
            <h3 className="ms-name">{song.name}</h3>
            <p><ArtistLinks name={song.artist} /> · {song.year}</p>
            <div className="ss-stories">{songs.map((item) => <p key={item.id} className={`ss-story ${item === song ? "is-on" : ""}`}>{item.story}</p>)}</div>
            <FullStory episode={song.hear}>
              <button type="button" className="is-main" onClick={() => preview.toggle(song.preview)}>
                <PlayMark isPlaying={isPlaying} /> <span>{isPlaying ? "pause" : "play it"}</span>
              </button>
              <AddButton key={song.id} song={song} label />
              <a href={song.source} target="_blank" rel="noreferrer"><span>read more</span> <Arrow /></a>
            </FullStory>
          </div>
        </div>
        <ol className="is-single" aria-label="From the last few days">
          {songs.map((item, index) => (
            <li key={item.id}>
              <button type="button" className="ss-day" aria-pressed={item === song} onClick={() => setChosen(item.id)}>
                <img src={item.image} alt="" width="56" height="56" loading="lazy" />
                <span className="ss-what">
                  <span className="ss-for">{item.theme}</span>
                  <span className="ss-by">{item.name} · {item.artist}</span>
                </span>
                <span className="ss-when">{index === 0 ? "today" : index === 1 ? "yesterday" : `${index} days ago`}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
