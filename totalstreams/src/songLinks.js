import { tinyCover } from "./api";
import { appleSearch } from "./appleMusic";

// Where a song leads. Ones that came from Apple Music (see SongsForYou.jsx) have no Spotify ID, so
// those search Spotify, and their album's page here is looked up once asked for.
export default function songLinks({ id, albumId, album, name, artist, artistId, image, apple }) {
  const appleUrl = apple ?? appleSearch(name, artist);
  return {
    href: albumId ? `/album?id=${albumId}` : appleUrl,
    bubble: {
      album: albumId ? { to: `/album?id=${albumId}`, cover: tinyCover(image) } : { find: { album, song: name, artist, artistId }, cover: image },
      spotify: albumId ? `https://open.spotify.com/track/${id}` : `https://open.spotify.com/search/${encodeURIComponent(`${name} ${artist}`)}`,
      apple: appleUrl,
    },
  };
}
