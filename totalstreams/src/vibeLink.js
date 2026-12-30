import { knownArtists } from "./yourArtists";

// The artists someone picked, and whose they are, packed into a link. It's all after the #, which browsers
// don't send, so it never reaches a server.
export const FEWEST = 3;
export const MOST = 8;
const LONGEST = 3000;
const PHOTO = "https://i.scdn.co/image/";
const photos = new Map(knownArtists.map(({ id, image }) => [id, image]));

export const packVibe = (name, artists) => {
  const data = [name.trim(), ...artists.map(({ id, name, image }) => [id, name, image?.startsWith(PHOTO) ? image.slice(PHOTO.length) : ""])];
  const text = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data))));
  return text.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
};

// Anyone can write a link, so only what looks right is let through. Null when it isn't one.
export const unpackVibe = (hash) => {
  const code = hash.replace(/^#/, "");
  if (!code || code.length > LONGEST) return null;
  try {
    const bytes = Uint8Array.from(atob(code.replaceAll("-", "+").replaceAll("_", "/")), (letter) => letter.charCodeAt(0));
    const [name, ...rows] = JSON.parse(new TextDecoder().decode(bytes));
    const artists = rows
      .filter(([id, artist]) => /^[A-Za-z0-9]{22}$/.test(id) && typeof artist === "string" && artist.trim())
      .map(([id, artist, photo]) => ({ id, name: artist.trim().slice(0, 100), image: /^[0-9a-f]{40}$/.test(photo) ? PHOTO + photo : photos.get(id) }));
    const once = [...new Map(artists.map((artist) => [artist.id, artist])).values()].slice(0, MOST);
    return once.length < FEWEST ? null : { name: typeof name === "string" ? name.trim().slice(0, 24) : "", artists: once };
  } catch {
    return null;
  }
};
