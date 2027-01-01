import { Link } from "react-router-dom";
import ArtistLinks from "./ArtistLinks";
import PreviewButton from "./PreviewButton";
import RowStar from "./RowStar";
import SaveButton from "./SaveButton";
import { showDay } from "./tour";

// "Starboy (Deluxe)" is just "Starboy" in a list.
const withoutEdition = (name) => name.replace(/\s*\([^)]*(deluxe|edition)[^)]*\)$/i, "");

const numberOf = ({ units, weeks, streams, date }) => {
  if (units) return <>{units.toLocaleString("en-US")}<span className="past-day">{weeks} week{weeks === 1 ? "" : "s"} at No. 1</span></>;
  return streams ? streams.toLocaleString("en-US") : showDay(new Date(date).toISOString());
};

// Albums with what they sold in a week, their streams, or the day they came out. Each row opens the album's page, and its number plays a song of it
// when `songOf` knows one.
export default function TopAlbums({ albums, songOf, preview }) {
  const player = preview.from(albums.map((album) => songOf?.(album)).filter(Boolean));
  return (
    <ol style={{ "--rows": Math.ceil(albums.length / 2) }}>
      {albums.map((album, index) => {
        const number = String(index + 1).padStart(2, "0");
        const song = songOf?.(album);
        return (
          <li key={album.albumId} className="ap-track">
            {song ? <PreviewButton number={number} name={album.name} url={song.preview} preview={player} /> : <span className="ap-number">{number}</span>}
            <div className="ap-row">
              <img src={album.image} alt="" width="40" height="40" loading="lazy" decoding="async" />
              <span className="ap-name">
                <Link to={`/album?id=${album.albumId}`} state={album.date && !album.units ? album : undefined} className="ap-open line">{withoutEdition(album.name)}</Link>
                <ArtistLinks name={album.artist} id={album.artistId} />
              </span>
              <span className={`ap-streams ${album.units || album.streams ? "" : "is-date"}`}>{numberOf(album)}</span>
            </div>
            <RowStar album={album} />
            <SaveButton kind="album" item={album} />
          </li>
        );
      })}
    </ol>
  );
}
