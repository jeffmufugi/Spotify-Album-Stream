import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { bigCover, tinyCover } from "./api";
import AddButton from "./AddButton";
import ArtistLinks from "./ArtistLinks";
import Arrow from "./Arrow";
import { pickFloating, SPOTS, units } from "./floatSpots";
import FollowButton from "./FollowButton";
import ListenBubble from "./ListenBubble";
import { usePlaylists } from "./playlistStore";
import PlayMark from "./PlayMark";
import songLinks from "./songLinks";
import tapSpot from "./tapSpot";
import UpNext from "./UpNext";
import useArtColors from "./useArtColors";

const titleSize = (name) => (name.length > 40 ? "is-long" : name.length > 18 ? "is-medium" : "");

// Songs by artists who are new to the visitor (see useDiscoverMix.js), one after another, to keep or skip. The covers floating by are the
// ones coming up, and tapping one plays it.
export default function Mix({ songs, isPersonal, hasArtists, current, preview, onPlay }) {
  const { playlists } = usePlaylists();
  const song = songs[current];
  const isPlaying = preview.url === song.preview;
  const first = Math.floor(current / SPOTS.length) * SPOTS.length;
  const floating = pickFloating(songs, SPOTS.length, first);
  const [listening, setListening] = useState(null); // the song the bubble is for, and where it opens
  const stopListening = useCallback(() => setListening(null), []);
  const heard = listening?.song;
  const colors = useArtColors(tinyCover(heard?.image));
  const listenTo = (event) => {
    const spot = tapSpot(event);
    if (spot) setListening({ song, spot });
  };

  return (
    <section className="ap-main hp-float" data-nav="In your lane">
      <div className="ap-info">
        <div>
          <p className="ap-kind">{isPersonal ? "In your lane" : "Discover"}</p>
          <div key={song.id} className="hp-current">
            <h2 className={`ap-title ${titleSize(song.name)}`}>
              <Link to={songLinks(song).href} onClick={listenTo} className="line" aria-haspopup="dialog">{song.name}</Link>
            </h2>
            <p className="ap-kind"><ArtistLinks name={song.artist} id={song.artistId} /></p>
            <p className={`${song.streams ? "ap-streams" : ""} hp-mix-count`}>{song.streams ? `${song.streams.toLocaleString("en-US")} streams` : song.year}</p>
            <p className="hp-reason">{song.reason}</p>
          </div>
        </div>
        <div className="hp-next">
          <h2>Up next:</h2>
          <ol>
            {[1, 2, 3, 4, 5, 6].map((step) => {
              const index = (current + step) % songs.length;
              const item = songs[index];
              return <UpNext key={item.id} item={item} size="44" onPick={() => onPlay(index)} />;
            })}
          </ol>
        </div>
        <div>
          <div className="hp-mix-progress" style={{ transform: `scaleX(${isPlaying ? preview.progress : 0})` }} />
          <div className="ap-links">
            <button type="button" className="is-main" onClick={() => onPlay(current)}>
              <PlayMark isPlaying={isPlaying} />
              <span>{isPlaying ? "stop" : "play"}</span>
            </button>
            <AddButton song={song} label />
            <button type="button" onClick={() => onPlay((current + 1) % songs.length)}>
              <span>next →</span>
            </button>
            {song.by && <FollowButton key={song.by.id} artist={song.by} />}
          </div>
          <p className="hp-mix-hint">
            {!hasArtists ? (
              <Link to="/you"><span className="line">pick artists you like to find more like them</span> <Arrow /></Link>
            ) : playlists.some((playlist) => playlist.songs.length > 0) ? (
              <Link to="/playlists"><span className="line">open your playlist</span> <Arrow /></Link>
            ) : (
              "Add the ones you like to build a playlist."
            )}
            <Link to="/vibe"><span className="line">read someone&apos;s vibe from three artists</span> <Arrow /></Link>
          </p>
        </div>
      </div>

      <div className="ap-cover">
        {/* The buttons beside it do the same, so keyboards and screen readers skip the moving copies. */}
        <div className={`hp-covers ${isPlaying ? "is-playing" : ""}`} aria-hidden="true">
          <div className="hp-floating">
            {[0, 100].map((below) =>
              floating.map((index, spot) => {
                const { left, top, size } = SPOTS[spot];
                const { id, name, artist, image } = songs[index];
                return (
                  <button
                    key={below + id}
                    type="button"
                    tabIndex={-1}
                    title={`${name} · ${artist}`}
                    style={{ left: units(left), top: units(top + below), width: units(size) }}
                    onClick={() => onPlay(index)}
                  >
                    <img src={image} alt="" loading="lazy" decoding="async" />
                  </button>
                );
              })
            )}
          </div>
          {isPlaying && (
            <button key={song.id} type="button" tabIndex={-1} className="hp-mix-cover" onClick={() => onPlay(current)}>
              <img src={bigCover(song.image)} alt="" />
            </button>
          )}
        </div>
      </div>
      {heard && (
        <ListenBubble
          spot={listening.spot}
          name={heard.name}
          {...songLinks(heard).bubble}
          song={heard}
          colors={colors}
          onClose={stopListening}
        />
      )}
    </section>
  );
}
