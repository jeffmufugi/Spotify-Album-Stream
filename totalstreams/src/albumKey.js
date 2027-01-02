import { plain } from "./appleMusic.js";

// Every edition of an album is the same one: "FRESH (Deluxe)" and "FRESH". New recordings, such as
// "(Taylor's Version)", are their own.
const EDITION = /\s*[([][^)\]]*\b(deluxe|expanded|edition|remaster(ed)?|bonus|anniversary|reissue|explicit|clean)\b[^)\]]*[)\]]|\s+-\s+(deluxe|expanded|remaster(ed)?)\b.*$/gi;
export const keyOf = ({ name, artistId }) => {
  const title = name.replace(EDITION, "").trim() || name;
  return `${artistId}/${(plain(title) || title.toLowerCase()).slice(0, 120)}`; // Some titles are only a sign, such as "÷"
};
