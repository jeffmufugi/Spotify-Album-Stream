import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAlbumMeta } from "./api";
import { fetchArtist } from "./artist";
import { newestFirst } from "./biggestAlbum";
import AlbumRow from "./AlbumRow";
import useNear from "./useNear";
import "./Home.css";

// More albums by the same artist. They can cost a RapidAPI request, so they only load once
// the visitor scrolls near them, and only once per artist. The newest come first.
export default function MoreAlbums({ albumId, artist }) {
  const client = useQueryClient();
  const [marker, near] = useNear(albumId);

  const { data } = useQuery({
    queryKey: ["moreAlbums", artist.id ?? artist.name],
    queryFn: async () => {
      // Direct visits already have a list, without what it takes to tell which album is the biggest.
      const more = client.getQueryData(["albumMeta", albumId])?.more;
      const page = ["artistOverview", artist.id];
      const known = client.getQueryData(page) ?? (artist.id && !more ? await client.fetchQuery({ queryKey: page, queryFn: fetchArtist }) : null);
      const albums = known?.popular?.length > 1 ? known.popular : known?.albums;
      if (albums?.length > 1) return { albums, biggest: known.biggest };
      return { albums: more ?? (await client.fetchQuery({ queryKey: ["albumMeta", albumId], queryFn: fetchAlbumMeta })).more };
    },
    enabled: near,
  });
  const biggest = data?.biggest;
  const albums = newestFirst(data?.albums ?? []).filter((album) => album.albumId !== albumId);

  return (
    <div ref={marker} className="hp">
      {albums.length > 0 && <AlbumRow title={`More from ${artist.name}`} biggest={biggest?.albumId === albumId ? null : biggest} albums={albums.map((album) => ({ ...album, artistId: album.artist === artist.name ? artist.id : undefined }))} />}
    </div>
  );
}
