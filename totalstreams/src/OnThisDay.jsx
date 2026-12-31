import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { pickAnniversaries, sayBirthday } from "./anniversaries";
import { fetchAlbum, getJson } from "./api";
import { getResults } from "./appleMusic";
import ArtistLinks from "./ArtistLinks";
import Arrow from "./Arrow";
import PlayMark from "./PlayMark";
import PreviewButton from "./PreviewButton";
import Reader, { PopUpLink } from "./Reader";
import { introduce } from "./recentPlays";
import useNear from "./useNear";
import "./Race.css";

const SONGS = 30; // Of each album at most
const inWords = new Intl.NumberFormat("en", { notation: "compact", compactDisplay: "long", maximumFractionDigits: 1 }); // "4.9 billion"

// This week's albums with their covers and songs, from one free lookup at Apple. The ones it doesn't have are left out.
const fetchAlbums = async () => {
  const picked = pickAnniversaries(await getJson("/anniversaries.json"));
  if (picked.length === 0) return [];
  const results = await getResults("lookup", { id: picked.map(({ apple }) => apple).join(","), entity: "song", limit: String(SONGS) });
  return picked.flatMap((album) => {
    const theirs = results.filter(({ collectionId }) => String(collectionId) === album.apple);
    const cover = theirs[0]?.artworkUrl100;
    if (!cover) return [];
    const songs = theirs
      .filter(({ kind, previewUrl }) => kind === "song" && previewUrl)
      .map((song) => ({
        id: `apple-${song.trackId}`,
        name: song.trackName,
        artist: album.artist,
        image: cover.replace(/[^/]+$/, "300x300bb.webp"),
        streams: 0, // Apple doesn't say
        year: String(album.year),
        album: album.name,
        albumId: album.id,
        apple: song.trackViewUrl,
        preview: song.previewUrl,
      }));
    // In the shape of the pop-up for new releases, which opens without using a lookup.
    return [{
      ...album,
      songs,
      id: album.apple,
      albumId: album.id,
      title: `${album.name} by ${album.artist}`,
      type: "Album",
      by: { name: album.artist },
      image: cover.replace(/[^/]+$/, "640x640bb.webp"),
      url: theirs[0].collectionViewUrl.split("?")[0],
    }];
  });
};

// Famous albums on their birthday, to play right there or open in the pop-up. The first one also shows what it's streamed
// since, and leads to its page to rate it, unless the month's lookups have run out.
export default function OnThisDay({ preview }) {
  const [opened, setOpened] = useState(null);
  const [near, isNear] = useNear("this-day");
  const today = new Date().toLocaleDateString("en-CA");
  const { data: albums = [] } = useQuery({ queryKey: ["anniversaries", today], queryFn: fetchAlbums, enabled: isNear, staleTime: Infinity, retry: 1 });
  const [lead, ...others] = albums;
  const { data: counted } = useQuery({ queryKey: ["album", lead?.albumId], queryFn: fetchAlbum, enabled: Boolean(lead?.albumId), retry: false });
  useEffect(() => introduce(albums.flatMap(({ songs }) => songs)), [albums]);
  if (!lead) return <div ref={near} />;

  const player = preview.from(lead.songs);
  const isPlaying = lead.songs.some((song) => song.preview === preview.url);
  return (
    <section className="hp-section np-section ap-tracks hp-songs ms">
      <div className="np-top"><h2 data-nav="This day">{lead.offset === 0 ? "On this day" : "Birthdays this week"}</h2></div>
      <div className="ms-body">
        <div className="ms-lead">
          <PopUpLink url={lead.url} onOpen={() => setOpened(lead)} className="ms-cover" aria-haspopup="dialog" aria-label={`${lead.name}: see the album`}><img src={lead.image} alt="" loading="lazy" /></PopUpLink>
          <div className="ms-text">
            <p className="ap-kind"><span className="txtx1 is-plain">{sayBirthday(lead)}</span></p>
            <p className="ms-name">{lead.name}</p>
            <p>{lead.artist} · {lead.year}</p>
            {counted?.total > 0 && (
              <>
                <p className="ms-count">{inWords.format(counted.total)}</p>
                <p>streams on Spotify so far</p>
              </>
            )}
            <div className="ap-links">
              {lead.songs.length > 0 && (
                <button type="button" className="is-main" onClick={() => player.toggle(isPlaying ? preview.url : lead.songs[0].preview)}>
                  <PlayMark isPlaying={isPlaying} /> <span>{isPlaying ? "pause" : "play it"}</span>
                </button>
              )}
              {counted && <Link to={`/album?id=${lead.albumId}`}><span>rate it</span> <Arrow /></Link>}
            </div>
          </div>
        </div>
        <ol className="is-single">
          {others.map((album, index) => {
            const number = String(index + 1).padStart(2, "0");
            const [, birthday, day] = sayBirthday(album).match(/^(.+?\d+(?: years? old)?|\d+ years? old) (.+)$/); // "turned 6", "on Friday"
            const playing = album.songs.find((song) => song.preview === preview.url);
            const url = (playing ?? album.songs[0])?.preview;
            return (
              <li key={album.id} className="ap-track">
                {url ? <PreviewButton number={number} name={album.name} url={url} preview={preview.from(album.songs)} /> : <span className="ap-number">{number}</span>}
                <div className="ap-row">
                  <img src={album.songs[0]?.image ?? album.image} alt="" width="40" height="40" loading="lazy" decoding="async" />
                  <span className="ap-name">
                    <PopUpLink url={album.url} onOpen={() => setOpened(album)} className="ap-open line" aria-haspopup="dialog">{album.name}</PopUpLink>
                    <ArtistLinks name={album.artist} />
                  </span>
                  <span className="ms-mark"><strong>{birthday}</strong>{day}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      {opened && <Reader kind="releases" items={albums} first={opened} onClose={() => setOpened(null)} />}
    </section>
  );
}
