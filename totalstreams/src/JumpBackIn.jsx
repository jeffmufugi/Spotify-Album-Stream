import { useState } from "react";
import AlbumRow from "./AlbumRow";
import { getRecentAlbums } from "./recentAlbums";

// The albums the visitor opened last. Their playlists are in the library below it.
export default function JumpBackIn() {
  const [albums] = useState(getRecentAlbums);
  if (albums.length === 0) return null;
  return <AlbumRow title="Jump back in" albums={albums} isLarge />;
}
