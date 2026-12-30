import { useEffect, useRef, useState } from "react";
import Arrow from "./Arrow";
import { drawScore } from "./drawCard";

const SIZE = 1080;
const URL_HERE = `${window.location.origin}/game`;

// A score as a picture. Phones share it with the words and link, and computers copy the words and link.
export default function GameCard({ title, score, note, tiles, text, children }) {
  const canvas = useRef(null);
  const [file, setFile] = useState(null); // Made ahead, as phones only open their share menu right after a tap
  const [message, setMessage] = useState(null);
  const key = JSON.stringify({ title, score, note, tiles });

  useEffect(() => {
    let isCurrent = true;
    const next = document.createElement("canvas");
    drawScore(next, JSON.parse(key)).then(() => {
      if (!isCurrent || !canvas.current) return;
      canvas.current.getContext("2d").drawImage(next, 0, 0);
      next.toBlob((blob) => isCurrent && blob && setFile(new File([blob], "my-score.png", { type: "image/png" })));
    }, () => {}); // The words still work without it
    return () => {
      isCurrent = false;
    };
  }, [key]);

  const share = async () => {
    const words = `${text}\n${URL_HERE}`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        const withPicture = { files: [file], text: words };
        return await navigator.share(file && navigator.canShare?.(withPicture) ? withPicture : { text: words });
      }
      await navigator.clipboard.writeText(words);
      setMessage("copied, paste it anywhere");
    } catch (error) {
      if (error.name === "AbortError") return; // They closed the share menu
      setMessage("couldn't share it");
    }
    setTimeout(() => setMessage(null), 2500);
  };

  return (
    <div className="gm-card">
      <canvas ref={canvas} width={SIZE} height={SIZE} role="img" aria-label={`${title}: ${score}, as a picture to share`} />
      <div className="ap-links">
        <button type="button" className="is-main" onClick={share}><span aria-live="polite">{message ?? "share your score"}</span> <Arrow /></button>
        {children}
      </div>
    </div>
  );
}
