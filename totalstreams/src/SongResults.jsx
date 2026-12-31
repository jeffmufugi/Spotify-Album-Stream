import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { fetchAlbum, tinyCover } from "./api";
import ArtistLinks from "./ArtistLinks";
import { appleSearch, fetchAppleSongs } from "./appleMusic";
import { topSongs } from "./charts.json";
import FlipNumber from "./FlipNumber";
import ListenBubble from "./ListenBubble";
import { refreshCounts, updateSong } from "./playlistStore";
import PreviewButton from "./PreviewButton";
import { introduce } from "./recentPlays";
import tapSpot from "./tapSpot";
import useArtColors from "./useArtColors";
import usePreview from "./usePreview";

const known = Object.fromEntries(
  topSongs.map(({ id, streams, apple }) => [id, { streams, apple: apple?.url, preview: apple?.preview }])
);

// The songs a search found. Searches don't include streams, and asking for all 20 would use up the
// monthly RapidAPI requests, so a song's streams and preview load when it's tapped.
export default function SongResults({ songs }) {
  const queryClient = useQueryClient();
  const [details, setDetails] = useState(known); // { streams, apple, preview, isLoading } by song
  const preview = usePreview().from(songs.map((song) => ({ streams: 0, ...song, ...details[song.id] })));
  const [listening, setListening] = useState(null); // the song the bubble is for, and where it opens
  const stopListening = useCallback(() => setListening(null), []);
  const heard = listening && { ...listening.song, ...details[listening.song.id] };
  const colors = useArtColors(tinyCover(heard?.image));

  const learn = (id, more) => setDetails((before) => ({ ...before, [id]: { ...before[id], ...more } }));

  const load = async (song) => {
    const { streams = song.streams, isLoading, apple } = details[song.id] ?? {};
    if (isLoading) return;
    if (!apple) {
      fetchAppleSongs({ artist: song.artist, tracks: [song] })
        .then(([found]) => {
          if (!found) return;
          const links = { apple: found.url, preview: found.preview };
          learn(song.id, links);
          introduce([{ streams: 0, ...song, ...details[song.id], ...links }]);
          updateSong(song.id, links);
        })
        .catch(() => {}); // The bubble searches Apple Music instead
    }
    if (streams || !song.albumId) return;
    learn(song.id, { isLoading: true, hasFailed: false });
    try {
      // The album page uses the same answer, so opening the album next is free.
      const { tracks } = await queryClient.fetchQuery({ queryKey: ["album", song.albumId], queryFn: fetchAlbum });
      const counts = tracks.find(({ id }) => id === song.id) ?? tracks.find(({ name }) => name === song.name);
      if (!counts?.streams) throw new Error("Not on its album");
      learn(song.id, { streams: counts.streams, isLoading: false });
      refreshCounts([{ id: song.id, streams: counts.streams }]);
    } catch {
      learn(song.id, { isLoading: false, hasFailed: true });
    }
  };

  const listenTo = (song) => (event) => {
    const spot = tapSpot(event);
    if (!spot) return;
    setListening({ song, spot });
    load(song);
  };

  return (
    <div className="ap-tracks hp-songs sp-songs">
      <ol style={{ "--rows": Math.ceil(songs.length / 2) }} className={songs.length > 1 ? undefined : "is-single"}>
        {songs.map((song, index) => {
          const number = String(index + 1).padStart(2, "0");
          const { streams = song.streams, isLoading, hasFailed, preview: url } = details[song.id] ?? {};
          return (
            <li key={song.id} className="ap-track">
              {url ? (
                <PreviewButton number={number} name={song.name} url={url} preview={preview} />
              ) : (
                <span className="ap-number">{number}</span>
              )}
              <div className="ap-row">
                <img src={song.image} alt="" width="40" height="40" loading="lazy" decoding="async" />
                <span className="ap-name">
                  <Link to={song.albumId ? `/album?id=${song.albumId}` : `/artistinfo?id=${song.artistId}`} onClick={listenTo(song)} className="ap-open line" aria-haspopup="dialog">{song.name}</Link>
                  <ArtistLinks name={song.artist} id={song.artistId} />
                </span>
                {streams ? (
                  <span className="ap-streams"><FlipNumber value={streams} /></span>
                ) : (
                  <span className="sp-tap">{isLoading ? "counting…" : hasFailed ? "no count" : "see streams"}</span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {heard && (
        <ListenBubble
          spot={listening.spot}
          name={heard.name}
          album={heard.albumId && { to: `/album?id=${heard.albumId}`, cover: tinyCover(heard.image) }}
          spotify={`https://open.spotify.com/track/${heard.id}`}
          apple={heard.apple ?? appleSearch(heard.name, heard.artist)}
          song={{
            id: heard.id,
            name: heard.name,
            artist: heard.artist,
            artistId: heard.artistId,
            albumId: heard.albumId,
            image: heard.image,
            streams: heard.streams ?? 0, // Filled in once it loads
            apple: heard.apple,
            preview: heard.preview,
          }}
          colors={colors}
          onClose={stopListening}
        />
      )}
    </div>
  );
}
