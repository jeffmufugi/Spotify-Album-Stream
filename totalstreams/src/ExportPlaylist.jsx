import { useState } from "react";
import appleIcon from "./assets/apple-music.png";
import spotifyIcon from "./assets/spotify-icon.png";
import Bubble from "./Bubble";
import "./ExportPlaylist.css";

// Spotify and Apple only let approved apps add playlists to people's accounts, so this goes through
// Tune My Music, which is one. It builds a playlist from a pasted list of songs.
const TRANSFER = "https://www.tunemymusic.com/transfer/freetext-to-";
const SERVICES = [
  { name: "Spotify", icon: spotifyIcon, url: `${TRANSFER}spotify` },
  { name: "Apple Music", icon: appleIcon, url: `${TRANSFER}apple-music` },
];

// "Artist - Song", so a dash within the song's own name would confuse it.
const toLine = ({ artist, name }) => `${artist} - ${name.replace(/ [-–] /g, " ")}`;

export default function ExportPlaylist({ songs, colors }) {
  const [step, setStep] = useState(null); // { service, isCopied }
  const list = songs.map(toLine).join("\n");

  const choose = async (service) => {
    try {
      await navigator.clipboard.writeText(list);
      setStep({ service, isCopied: true });
    } catch {
      setStep({ service, isCopied: false }); // They copy it themselves
    }
  };

  return (
    <Bubble
      id="export-playlist"
      titleId="export-playlist-title"
      button={{ children: "export" }}
      colors={colors}
      onClosed={() => setStep(null)}
    >
      {step ? (
        <>
          <h3 id="export-playlist-title">{step.isCopied ? "Your songs are copied" : "Copy your songs"}</h3>
          {!step.isCopied && (
            <textarea className="ex-list" readOnly rows={4} value={list} aria-label="Your songs" onFocus={(event) => event.target.select()} />
          )}
          <ol className="ex-steps">
            <li>Open Tune My Music, a free transfer site.</li>
            <li>Paste your songs and convert them.</li>
            <li>Sign in to {step.service.name} there to save the playlist.</li>
          </ol>
          <a className="bb-go" href={step.service.url} target="_blank" rel="noreferrer">
            <img src={step.service.icon} alt="" width="20" height="20" />
            Open and paste ↗
          </a>
        </>
      ) : (
        <>
          <h3 id="export-playlist-title">Export to</h3>
          <div className="ex-services">
            {SERVICES.map((service) => (
              <button key={service.name} type="button" onClick={() => choose(service)}>
                <img src={service.icon} alt="" width="24" height="24" />
                {service.name}
              </button>
            ))}
          </div>
        </>
      )}
    </Bubble>
  );
}
