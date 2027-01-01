import { useEffect } from "react";
import { Link } from "react-router-dom";
import AlbumLink from "./AlbumLink";
import Arrow from "./Arrow";
import PlayMark from "./PlayMark";
import { introduce } from "./recentPlays";
import usePreview from "./usePreview";
import useStoryMusic from "./useStoryMusic";

// In a story's pop-up: the song or album the headline is about, to play right there or open here.
// It's looked up once the story is in the middle.
export default function StoryMusic({ story, isResting }) {
  const music = useStoryMusic(story, isResting);
  const songs = music?.songs ?? [];
  const preview = usePreview().from(songs);
  const isPlaying = songs.some((song) => song.preview === preview.url);
  useEffect(() => introduce(music?.songs ?? []), [music]);

  return (
    <div className={`np-music ${music ? "is-found" : ""}`}>
      <div>
        {music && (
          <div className="np-music-row">
            {songs.length > 0 ? (
              <button type="button" className="np-music-cover" aria-label={`${isPlaying ? "Pause" : "Play"} ${music.name}`} onClick={() => preview.toggle(isPlaying ? preview.url : songs[0].preview)}>
                <img src={music.image} alt="" />
                <PlayMark isPlaying={isPlaying} />
              </button>
            ) : (
              <span className="np-music-cover"><img src={music.image} alt="" /></span>
            )}
            <p>
              <span>{music.name}</span>
              <span>{music.kind}{music.artist && ` · ${music.artist}`}</span>
            </p>
            {music.page.to ? (
              <Link to={music.page.to}>open <Arrow /></Link>
            ) : (
              <AlbumLink {...music.page}>{(message) => <>{message ?? "open"} <Arrow /></>}</AlbumLink>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
