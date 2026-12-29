export default function PlayMark({ isPlaying }) {
  return (
    <svg className="hp-playmark" viewBox="0 0 16 16" aria-hidden="true">
      <path d={isPlaying ? "M4 3h3v10H4zM9 3h3v10H9z" : "M4.5 2.5v11l9-5.5z"} />
    </svg>
  );
}
