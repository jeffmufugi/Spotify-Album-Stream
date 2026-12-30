import ArtistLinks from "./ArtistLinks";

// One line of an "Up next" list. Tapping it plays or shows the item; the artist's name goes to their page.
export default function UpNext({ item, size, onPick }) {
  return (
    <li className="hp-queued">
      <img src={item.image} alt="" width={size} height={size} loading="lazy" />
      <span>
        <button type="button" className="ap-open" onClick={onPick}>
          <span className="hp-name"><span className="line">{item.name}</span></span>
        </button>
        <ArtistLinks name={item.artist} id={item.artistId} className="hp-by" />
      </span>
    </li>
  );
}
