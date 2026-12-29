import Bubble from "./Bubble";
import "./RoyaltyInfo.css";

// Spotify doesn't publish a rate, so the range comes from a distributor that pays artists.
const SOURCES = [
  ["TuneCore: pay per stream", "https://www.tunecore.com/guides/how-much-does-spotify-pay"],
  ["Spotify: how royalties work", "https://support.spotify.com/us/artists/article/understanding-spotify-royalties/"],
];

// An "i" button that explains the estimate.
export default function RoyaltyInfo({ colors }) {
  return (
    <Bubble
      id="royalty-info"
      titleId="royalty-info-title"
      button={{ className: "ri-button", "aria-label": "How this is estimated", children: "i" }}
      colors={colors}
    >
      <h3 id="royalty-info-title">How we estimate this</h3>
      <p>
        Total Spotify streams × $0.003–$0.005, the average range reported by TuneCore, which distributes music for
        artists.
      </p>
      <p>
        Spotify doesn&apos;t set a rate per stream. It pays rights holders by their share of all streams, and labels,
        writers and artists split that.
      </p>
      <h4>Sources</h4>
      <ul>
        {SOURCES.map(([label, url]) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noreferrer">{label} ↗</a>
          </li>
        ))}
      </ul>
    </Bubble>
  );
}
