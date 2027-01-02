import { useEffect, useState } from "react";

// `value` once it has held still for a moment, so nothing big loads for the ones someone slides past.
export default function useRested(value, time = 250) {
  const [rested, setRested] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setRested(value), time);
    return () => clearTimeout(timer);
  }, [value, time]);
  return rested;
}
