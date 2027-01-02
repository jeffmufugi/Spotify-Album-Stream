import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { fetchAlbumMeta } from "./api";
import { plain } from "./appleMusic";
import Arrow from "./Arrow";
import { newReleases, trending } from "./charts.json";
import findAlbumPage from "./findAlbumPage";
import { meaningOf } from "./ratingWords";
import { useRating } from "./Reviews";
import { hasReviews } from "./reviewStore";
import { PickStars } from "./Stars";
import "./RateLine.css";

const known = new Map([...trending, ...newReleases].map((album) => [album.albumId, album]));
const quiet = (event) => event.stopPropagation();

// Five small stars to tap, and a few words: what everyone gave the album, or what their own stars mean. `album` is null until
// it's known, and `name` says which one it is where that isn't clear. `onRate` hears about a tap. `first` are stars they tapped before it was known.
export default function RateLine({ album, name, first = null, className = "", onRate }) {
  const { summary, isError, stars, rate, isBusy, error, popUp } = useRating(album);
  const [over, setOver] = useState(null);
  const isGiven = useRef(false);
  useEffect(() => {
    if (!first || !album || isGiven.current) return;
    isGiven.current = true;
    rate(first);
  });
  const { count = 0, average, mine } = summary ?? {};
  if (!hasReviews) return null;
  const everyone = count > 0 ? `rate it · ${(average / 2).toFixed(1)} (${count.toLocaleString("en-US")})` : "rate it first";
  const words = over ? meaningOf(over) : mine ? "your rating" : name ? `rate ${name}` : everyone;
  return (
    <div className={`rl ${className}`}>
      <PickStars
        stars={stars ?? (album ? null : first)}
        isBusy={isBusy}
        onOver={setOver}
        onPick={(value) => {
          onRate?.();
          rate(value);
        }}
      />
      <span className="rl-words" role="status">{error ?? (isError ? "couldn't load the ratings" : words)}</span>
      {/* On the page itself, so a tap in it isn't one on the slideshow or strip the stars are in */}
      {popUp && createPortal(<div className="hp yo rl-up" onClick={quiet} onPointerDown={quiet} onPointerMove={quiet} onPointerUp={quiet}>{popUp}</div>, document.body)}
    </div>
  );
}

// The album a song is on, as ratings know it: { to, album }. `album` is null when it's someone else's, such as a
// soundtrack, which is rated on its own page. Null when there's no page for it.
const findAlbum = async (client, { albumId, album, name, artist, artistId }) => {
  const page = albumId ? { to: `/album?id=${albumId}`, state: known.get(albumId) } : await findAlbumPage(client, { album, song: name, artist, artistId });
  if (!page) return null;
  const id = page.to.split("=").pop();
  const found = page.state?.name && page.state.image ? page.state : await client.fetchQuery({ queryKey: ["albumMeta", id], queryFn: fetchAlbumMeta });
  const isTheirs = artistId && plain(artist).startsWith(plain(found.artist ?? artist));
  return { to: page.to, album: isTheirs ? { albumId: id, name: found.name, artist: found.artist ?? artist, artistId, image: found.image } : null };
};

// The same for the album a song is on. Looking that up takes a request, so it waits for a tap unless it `isWanted` already.
// `label` is what it says until then. When it `hasStars`, those are there from the start.
export function RateSong({ song, label = "rate the album", isWanted = false, hasStars = false, className = "", onRate }) {
  const client = useQueryClient();
  const [isAsked, setAsked] = useState(false); // Or the stars they gave
  const isOn = isWanted || isAsked;
  const { data, isError } = useQuery({ queryKey: ["albumOf", song.id], queryFn: () => findAlbum(client, song), enabled: hasReviews && isOn, staleTime: Infinity, retry: false });
  if (!hasReviews) return null;
  const first = typeof isAsked === "number" ? isAsked : null;
  if (!isOn && hasStars) {
    return (
      <div className={`rl ${className}`}>
        <PickStars
          stars={null}
          onPick={(value) => {
            onRate?.();
            setAsked(value);
          }}
        />
        <span className="rl-words">rate the album</span>
      </div>
    );
  }
  if (!isOn) {
    return (
      <button
        type="button"
        className={`rl is-closed ${className}`}
        aria-label={`Rate the album ${song.name} is on`}
        onClick={() => {
          onRate?.();
          setAsked(true);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z" /></svg>
        <span className="line">{label}</span>
      </button>
    );
  }
  if (isError || data === null) return isWanted ? null : <p className={`rl ${className}`}>couldn&apos;t find the album</p>;
  if (data && !data.album) return <Link className={`rl ${className}`} to={data.to}><span className="line">rate the album</span> <Arrow /></Link>;
  return <RateLine album={data?.album ?? null} name={data?.album.name ?? "the album"} first={first} className={className} onRate={onRate} />;
}
