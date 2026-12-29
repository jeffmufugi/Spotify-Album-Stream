import { useEffect, useRef, useState } from "react";
import Arrow from "./Arrow";
import drawCard, { HEIGHT, WIDTH } from "./drawCard";

// The visitor's taste as a picture. Phones open their share menu with it, and computers save it.
export default function TasteCard({ children, ...taste }) {
  const canvas = useRef(null);
  const [file, setFile] = useState(null); // Made ahead, as phones only open their share menu right after a tap
  const [message, setMessage] = useState(null);
  const key = JSON.stringify(taste);

  // Drawn on the side first, so a slower earlier drawing never replaces a newer one.
  useEffect(() => {
    let isCurrent = true;
    const timer = setTimeout(async () => {
      const next = document.createElement("canvas");
      await drawCard(next, JSON.parse(key));
      if (!isCurrent || !canvas.current) return;
      canvas.current.getContext("2d").drawImage(next, 0, 0);
      next.toBlob((blob) => isCurrent && blob && setFile(new File([blob], "my-taste.png", { type: "image/png" })));
    }, 250);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [key]);

  const share = async () => {
    try {
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      setMessage("saved to your downloads");
    } catch (error) {
      if (error.name === "AbortError") return; // They closed the share menu
      setMessage("couldn't share it");
    }
    setTimeout(() => setMessage(null), 2500);
  };

  return (
    <div className="yo-card">
      <canvas ref={canvas} width={WIDTH} height={HEIGHT} role="img" aria-label="Your taste as a picture to share" />
      <div className="ap-links">
        <button type="button" className="is-main" onClick={share} disabled={!file}>
          <span aria-live="polite">{message ?? "share your card"}</span>
          <Arrow />
        </button>
        {children}
      </div>
    </div>
  );
}
