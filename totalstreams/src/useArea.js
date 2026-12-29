import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import { CITY_CHOICES } from "./bigCities";

// Where to look for shows: the DMV unless the visitor chose their estimated area ("auto"), a city, one
// of `venues`, or "everywhere".
export const HOME = { name: "DC / DMV", lat: 38.91, lon: -77.04 };
const KEY = "showsNear";
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? HOME.name;
  } catch {
    return HOME.name;
  }
};

export default function useArea(venues) {
  const [choice, setChoice] = useState(read);
  const { data: estimated } = useQuery({
    queryKey: ["area"],
    queryFn: async () => (await getJson("/api/area")).area,
    staleTime: Infinity,
    retry: false,
  });
  const choose = (next) => {
    setChoice(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Storage is full or off
    }
  };
  const venue = venues.find((name) => name === choice);
  const isKnown = venue || choice === "everywhere" || (choice === "auto" && estimated);
  const city = CITY_CHOICES.find(({ name }) => name === choice);
  return {
    area: choice === "everywhere" ? null : (choice === "auto" && estimated) || city || HOME,
    venue,
    estimated,
    choice: isKnown || city ? choice : HOME.name,
    choose,
  };
}
