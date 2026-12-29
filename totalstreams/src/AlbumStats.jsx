import "./AlbumStats.css";

const shareOf = (part, total) => {
  const percent = Math.round((part / total) * 100);
  return percent < 1 ? "under 1%" : `${percent}%`;
};

// The album's biggest song and its share of the streams.
export default function AlbumStats({ tracks, total }) {
  if (!total || tracks.length < 2) return null;
  const biggest = tracks.reduce((best, track) => (track.streams > best.streams ? track : best));

  return (
    <section className="as">
      <h2>Biggest song:</h2>
      <p className="as-main">{biggest.name}</p>
      <p>{shareOf(biggest.streams, total)} of all streams</p>
    </section>
  );
}
