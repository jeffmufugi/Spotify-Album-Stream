import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { largeCover, tinyCover } from "./api";
import { appleSearch } from "./appleMusic";
import AddButton from "./AddButton";
import ArtistLinks from "./ArtistLinks";
import Arrow from "./Arrow";
import ListenBubble from "./ListenBubble";
import { usePlaylists } from "./playlistStore";
import PlayMark from "./PlayMark";
import tapSpot from "./tapSpot";
import UpNext from "./UpNext";
import useArtColors from "./useArtColors";

// The covers float by in four columns, each a little out of step with the next. Every column holds
// the same sizes in another order, so the gaps stay even and the columns repeat together.
// Measured in hundredths of the whole picture.
const GAP = 5;
const COLUMNS = [
  { sizes: [22, 18, 21, 19], start: 0 },
  { sizes: [19, 21, 18, 22], start: -13 },
  { sizes: [21, 19, 22, 18], start: -5 },
  { sizes: [18, 22, 19, 21], start: -15 },
];
const units = (count) => `calc(var(--unit) * ${count})`;
const SPOTS = COLUMNS.flatMap(({ sizes, start }, column) =>
  sizes.map((size, row) => ({
    left: column * 25 + (25 - size) / 2,
    top: start + sizes.slice(0, row).reduce((sum, above) => sum + above + GAP, 0),
    size,
  }))
);

// The next songs that each have a cover of their own.
const pickFloating = (songs, first) => {
  const covers = new Map();
  for (let step = 0; step < songs.length && covers.size < SPOTS.length; step++) {
    const index = (first + step) % songs.length;
    if (!covers.has(songs[index].image)) covers.set(songs[index].image, index);
  }
  return [...covers.values()];
};

const titleSize = (name) => (name.length > 40 ? "is-long" : name.length > 18 ? "is-medium" : "");

// Songs picked for the visitor, one after another, to keep or skip. The covers floating by are the
// ones coming up, and tapping one plays it.
export default function Mix({ songs, current, preview, onPlay, sectionRef }) {
  const { playlists } = usePlaylists();
  const song = songs[current];
  const isPlaying = preview.url === song.preview;
  const first = Math.floor(current / SPOTS.length) * SPOTS.length;
  const floating = pickFloating(songs, first);
  const [listening, setListening] = useState(null); // the song the bubble is for, and where it opens
  const stopListening = useCallback(() => setListening(null), []);
  const heard = listening?.song;
  const colors = useArtColors(tinyCover(heard?.image));
  const listenTo = (event) => {
    const spot = tapSpot(event);
    if (spot) setListening({ song, spot });
  };

  return (
    <section ref={sectionRef} className="ap-main hp-float" data-nav="Mix">
      <div className="ap-info">
        <div>
          <p className="ap-kind">Your mix</p>
          <div key={song.id} className="hp-current">
            <h2 className={`ap-title ${titleSize(song.name)}`}>
              <Link to={`/album?id=${song.albumId}`} onClick={listenTo} className="line" aria-haspopup="dialog">{song.name}</Link>
            </h2>
            <p className="ap-kind"><ArtistLinks name={song.artist} id={song.artistId} /></p>
            <p className="ap-streams hp-mix-count">{song.streams.toLocaleString("en-US")} streams</p>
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
          </div>
          <p className="hp-mix-hint">
            {playlists.some((playlist) => playlist.songs.length > 0) ? (
              <Link to="/playlists"><span className="line">open your playlist</span> <Arrow /></Link>
            ) : (
              "Add the ones you like to build a playlist."
            )}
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
              <img src={largeCover(song.image)} alt="" />
            </button>
          )}
        </div>
      </div>
      {heard && (
        <ListenBubble
          spot={listening.spot}
          name={heard.name}
          album={{ to: `/album?id=${heard.albumId}`, cover: tinyCover(heard.image) }}
          spotify={`https://open.spotify.com/track/${heard.id}`}
          apple={heard.apple ?? appleSearch(heard.name, heard.artist)}
          song={heard}
          colors={colors}
          onClose={stopListening}
        />
      )}
    </section>
  );
}
