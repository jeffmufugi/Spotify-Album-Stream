import "./AlbumStats.css";

// Spotify doesn't pay a set amount per stream; most estimates of the average fall between these.
const PER_STREAM = [0.003, 0.005];

const shareOf = (part, total) => {
  const percent = Math.round((part / total) * 100);
  return percent < 1 ? "under 1%" : `${percent}%`;
};

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumSignificantDigits: 2,
});

// The album's biggest song with its share of the streams, and roughly what the streams paid out.
export default function AlbumStats({ tracks, total }) {
  if (!total) return null;
  const biggest = tracks.reduce((best, track) => (track.streams > best.streams ? track : best));
  const [low, high] = PER_STREAM.map((rate) => money.format(total * rate));

  return (
    <div className="as">
      {tracks.length > 1 && (
        <section>
          <h2>Biggest song:</h2>
          <p className="as-main">{biggest.name}</p>
          <p>{shareOf(biggest.streams, total)} of all streams</p>
        </section>
      )}
      <section>
        <h2>Estimated payout:</h2>
        <p className="as-main">{low}–{high}</p>
        <p title="Based on an average of $0.003 to $0.005 per stream. Spotify doesn't publish a set rate.">
          rough guess, shared by labels, writers and artists
        </p>
      </section>
    </div>
  );
}
