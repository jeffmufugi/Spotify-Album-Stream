import { largeCover } from "./api";
import "./Playlists.css";

const TILES = 6; // One big and five small squares fill the cover

// Built from the songs' art. The most streamed song gets the big square.
export default function SongCover({ songs, name }) {
  const art = [...new Set([...songs].sort((a, b) => b.streams - a.streams).map(({ image }) => image).filter(Boolean))].slice(0, TILES);
  return (
    <div className="pl-cover" role="img" aria-label={`${name} cover`}>
      {Array.from({ length: TILES }, (_, index) =>
        art[index] ? <img key={art[index]} src={largeCover(art[index])} alt="" /> : <span key={index} />
      )}
    </div>
  );
}
