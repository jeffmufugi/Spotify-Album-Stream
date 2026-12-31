const DAY = 24 * 60 * 60 * 1000;
const short = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1, roundingMode: "floor" });

export const isFresh = (daily) => !!daily && Date.now() - Date.parse(daily.updated) < 3 * DAY;

// "+14,887,745 in the past day", or "+14.8M past day" where there's less room. Some artists are counted less often, and theirs says "a day" instead.
export default function PastDay({ daily, isShort = false }) {
  if (!daily) return null;
  const age = Date.now() - Date.parse(daily.updated);
  if (age > 8 * DAY) return null;
  return (
    <span className="past-day">
      <span>+{isShort ? short.format(daily.streams) : daily.streams.toLocaleString("en-US")}</span> {isFresh(daily) ? (isShort ? "past day" : "in the past day") : "a day"}
    </span>
  );
}
