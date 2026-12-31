// What a song's title says besides its name: "Title (feat. A & B) [From a film]".
const GUESTS = /\s*[([](?:(?:feat|ft|featuring)\b\.?|with\b)\s+([^)\]]+)[)\]]/i;
const LOOSE_GUESTS = /\s+(?:feat|ft)\b\.?\s+(.+)$/i; // Without brackets, up to the end
const SOURCE = /\s+(?:[([]|[-–] )from\b.*$/i;

// "(With You)" is part of a name. "(with SZA)" is a guest.
const findGuests = (title) => {
  const found = title.match(GUESTS);
  if (found && !/^\s*[([]With/.test(found[0])) return found;
  return title.match(LOOSE_GUESTS);
};

// Just the song's own name.
export function shortName(title) {
  const guests = findGuests(title);
  const name = guests ? title.replace(guests[0], "") : title;
  return name.replace(SOURCE, "").trim() || title;
}

// Everyone else on it. "The" never starts a new guest, as in "Tyler, The Creator" and "King Gizzard & the Lizard Wizard".
export function guestsOf(title, artist = "") {
  const names = findGuests(title)?.[1].split(/\s*,\s*(?:&\s+|and\s+)?(?!\s*the\b)|\s+(?:&|and)\s+(?!\s*the\b)/i) ?? [];
  return names.map((name) => name.trim()).filter((name) => name && !artist.toLowerCase().includes(name.toLowerCase()));
}
