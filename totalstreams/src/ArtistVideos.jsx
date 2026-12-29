import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import { fetchAppleVideos } from "./appleMusic";
import { isStill, keyOf, songOf, withoutGuests, withPicture } from "./youtube";
import useNear from "./useNear";
import VideoRow from "./VideoRow";

const MOST = 12; // In the top videos
const EXTRAS = /\b(behind the scenes|bts|teaser|trailer|preview|making of|live|acoustic|performance|interview|remix|sped up|slowed|vevo presents|story of)\b/i;

const fetchYouTube = async (id) => {
  const { top, latest } = await getJson(`/api/artistvideos?id=${id}`);
  const prepare = (video) => ({ ...video, source: "youtube", show: "YouTube", name: songOf(video.title) });
  return { top: top.map(prepare), latest: latest.map(prepare) };
};

// The most viewed, each song once.
const pickTop = ({ top }) => {
  const videos = top.filter(({ title }) => !isStill(title));
  return videos
    .filter((video, index) => videos.findIndex((other) => keyOf(other.name) === keyOf(video.name)) === index)
    .sort((a, b) => b.views - a.views)
    .slice(0, MOST);
};

// A video for each of the album's songs that has one, in the album's order: YouTube's, which play
// in full and have views, or else Apple Music's. Other versions, such as acoustic ones, come last.
const pickAlbum = (tracks, { top, latest }, apple) => {
  const used = new Set();
  const videos = [...top, ...latest, ...apple].filter(({ title }) => !isStill(title));
  return tracks.flatMap((track) => {
    const key = keyOf(track.name);
    if (!key || used.has(key)) return [];
    used.add(key);
    const matches = videos.filter(({ name }) => keyOf(name) === key);
    const isSame = ({ title, name }) =>
      withoutGuests(name).length <= withoutGuests(track.name).length + 1 && (!EXTRAS.test(title) || EXTRAS.test(track.name));
    const video = matches.find(isSame) ?? matches[0];
    return video ? [{ ...video, artists: track.artists }] : [];
  });
};

// An album's music videos when given its `tracks`, or else the artist's most viewed ones. They load
// once the visitor scrolls near them. `onOpen` lets the page stop its music.
export default function ArtistVideos({ artist, album, tracks, onOpen }) {
  const [marker, isNear] = useNear(album ?? artist.id);
  const { data: videos, isLoading } = useQuery({
    queryKey: ["artistVideos", artist.id ?? artist.name, album],
    queryFn: async () => {
      const [youtube, apple] = await Promise.all([
        artist.id ? fetchYouTube(artist.id).catch(() => null) : null,
        tracks ? fetchAppleVideos(artist.name).catch(() => []) : [],
      ]);
      const lists = youtube ?? { top: [], latest: [] };
      const picks = tracks ? pickAlbum(tracks, lists, apple) : pickTop(lists);
      return Promise.all(picks.map((video) => (video.source === "youtube" ? withPicture(video) : video)));
    },
    enabled: isNear,
    staleTime: 60 * 60 * 1000,
  });

  return (
    <div ref={marker} className="hp">
      {(isLoading || videos?.length > 0) && (
        <VideoRow title={tracks ? "Music videos:" : "Top videos on YouTube:"} videos={videos} onOpen={onOpen} />
      )}
    </div>
  );
}
