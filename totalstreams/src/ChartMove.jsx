import { inWords } from "./chartMoves";

// "↑2", "↓1" or "new" after a name on a chart.
export default function ChartMove({ move }) {
  if (!move) return null;
  return (
    <span className="chart-move" role="img" aria-label={inWords(move)}>
      {move === "new" ? "new" : `${move > 0 ? "↑" : "↓"}${Math.abs(move)}`}
    </span>
  );
}
