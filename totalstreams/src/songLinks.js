import { tinyCover } from "./api";
import { appleSearch } from "./appleMusic";

// Where a song leads. Ones that came from Apple Music (see SongsForYou.jsx) have no Spotify ID or album
// page here, so those search Spotify and link to Apple instead.
export default function songLinks({ id, albumId, name, artist, image, apple }) {
  const appleUrl = apple ?? appleSearch(name, artist);
  return {
    href: albumId ? `/album?id=${albumId}` : appleUrl,
    bubble: {
      album: albumId && { to: `/album?id=${albumId}`, cover: tinyCover(image) },
      spotify: albumId ? `https://open.spotify.com/track/${id}` : `https://open.spotify.com/search/${encodeURIComponent(`${name} ${artist}`)}`,
      apple: appleUrl,
    },
  };
}
