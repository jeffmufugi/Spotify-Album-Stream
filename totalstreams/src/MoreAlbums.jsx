import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAlbumMeta } from "./api";
import AlbumRow from "./AlbumRow";
import useNear from "./useNear";
import "./Home.css";

// More albums by the same artist. They can cost a RapidAPI request, so they only load once
// the visitor scrolls near them, and only once per artist.
export default function MoreAlbums({ albumId, artist }) {
  const client = useQueryClient();
  const [marker, near] = useNear(albumId);

  const { data } = useQuery({
    queryKey: ["moreAlbums", artist.id ?? artist.name],
    queryFn: async () => {
      // Visitors coming from the artist's page already have the list.
      const seen = client.getQueryData(["artistOverview", artist.id])?.albums;
      if (seen?.length > 1) return seen;
      return (await client.fetchQuery({ queryKey: ["albumMeta", albumId], queryFn: fetchAlbumMeta })).more;
    },
    enabled: near,
  });
  const albums = data?.filter((album) => album.albumId !== albumId) ?? [];

  return (
    <div ref={marker} className="hp">
      {albums.length > 0 && <AlbumRow title={`More from ${artist.name}`} albums={albums.map((album) => ({ ...album, artistId: album.artist === artist.name ? artist.id : undefined }))} />}
    </div>
  );
}
