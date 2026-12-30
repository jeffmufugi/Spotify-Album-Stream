import { artistsOf } from "./taste";

// A visitor's taste, packed into a link for a friend. It's all after the #, which browsers don't
// send, so it never reaches a server.
const MOST_SONGS = 24;
const MOST_ARTISTS = 60;
const LONGEST = 12000; // Characters in a link we'd open
const COVER = "https://i.scdn.co/image/";

const through = async (bytes, stream) => new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();

export const packTaste = async (name, songs) => {
  const data = {
    n: name.trim(),
    s: songs
      .filter(({ albumId }) => albumId) // Songs from Apple Music have none, and the link needs one
      .slice(0, MOST_SONGS)
      .map((song) => [song.id, song.name, song.artist, song.artistId ?? "", song.albumId ?? "", song.image?.replace(COVER, "") ?? "", song.streams ?? 0]),
    a: artistsOf(songs).slice(0, MOST_ARTISTS).map((artist) => artist.name),
  };
  const packed = new Uint8Array(await through(JSON.stringify(data), new CompressionStream("deflate-raw")));
  const text = btoa(String.fromCharCode(...packed));
  return `${window.location.origin}/match#${text.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")}`;
};

// Anyone can write a link, so only what looks right is let through.
const isId = (id) => typeof id === "string" && /^[A-Za-z0-9]{22}$/.test(id);
const toText = (text, most) => (typeof text === "string" ? text.trim().slice(0, most) : "");

export const unpackTaste = async (hash) => {
  const code = hash.replace(/^#/, "");
  if (!code || code.length > LONGEST) throw new Error("Not a match link");
  const bytes = Uint8Array.from(atob(code.replaceAll("-", "+").replaceAll("_", "/")), (letter) => letter.charCodeAt(0));
  const { n, s, a } = JSON.parse(new TextDecoder().decode(await through(bytes, new DecompressionStream("deflate-raw"))));
  const songs = s
    .slice(0, MOST_SONGS)
    .filter(([id, name, artist, , albumId]) => isId(id) && toText(name, 200) && toText(artist, 100) && isId(albumId))
    .map(([id, name, artist, artistId, albumId, image, streams]) => ({
      id,
      name: toText(name, 200),
      artist: toText(artist, 100),
      artistId: isId(artistId) ? artistId : undefined,
      albumId,
      image: /^[0-9a-f]{40}$/.test(image) ? COVER + image : undefined,
      streams: Number.isSafeInteger(streams) && streams > 0 ? streams : 0,
    }));
  if (songs.length === 0) throw new Error("No songs in the link");
  const artists = a.slice(0, MOST_ARTISTS).map((name) => toText(name, 100)).filter(Boolean);
  return { name: toText(n, 24) || "A friend", songs, artists: [...new Set(artists)] };
};
