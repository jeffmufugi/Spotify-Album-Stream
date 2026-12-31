import { inWords } from "./chartMoves";

// "↑2", "↓1", "new" or "back" after a name on a chart.
export default function ChartMove({ move }) {
  if (!move) return null;
  return (
    <span className="chart-move" role="img" aria-label={inWords(move)}>
      {typeof move === "string" ? move : `${move > 0 ? "↑" : "↓"}${Math.abs(move)}`}
    </span>
  );
}
