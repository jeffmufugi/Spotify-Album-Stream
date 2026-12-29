import { useState } from "react";
import Arrow from "./Arrow";

// Shares a link: phones open their share menu, and computers copy it.
export default function ShareButton({ label, title, url, className }) {
  const [message, setMessage] = useState(null);
  const share = async () => {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      setMessage("link copied");
    } catch (error) {
      if (error.name === "AbortError") return; // They closed the share menu
      setMessage("couldn't copy the link");
    }
    setTimeout(() => setMessage(null), 2500);
  };
  return (
    <button type="button" className={className} onClick={share} disabled={!url}>
      <span aria-live="polite">{message ?? label}</span>
      <Arrow />
    </button>
  );
}
