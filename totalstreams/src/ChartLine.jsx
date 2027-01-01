import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import { findNumberOne, sayNumberOne } from "./numberOnes";

// What the album did on the US chart, if it was ever No. 1 there. Other albums show nothing.
export default function ChartLine({ album }) {
  const { data } = useQuery({ queryKey: ["numberOnes"], queryFn: () => getJson("/numberones.json"), staleTime: Infinity });
  const found = data && findNumberOne(data, album);
  return found ? <p className="ap-chart" title="From Billboard's chart, by way of Wikipedia">{sayNumberOne(found)}</p> : null;
}
