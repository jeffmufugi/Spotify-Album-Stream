import { useEffect, useState } from "react";
import { bigCover } from "./api";
import Arrow from "./Arrow";
import { drawFact } from "./drawCard";
import { shortCount } from "./shortCount";

const MANY = 5;

// An old hit as a picture to post, with the biggest of its year and how much each is played now. Phones open their share menu with it, and computers save it.
export default function ShareHit({ hit, text, day, songs }) {
  const [file, setFile] = useState(null); // Made ahead, as phones only open their share menu right after a tap
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let isCurrent = true;
    const canvas = document.createElement("canvas");
    const biggest = songs.filter(({ id }) => id !== hit.id).sort((a, b) => a.place - b.place).slice(0, MANY - 1);
    const five = [...biggest, hit].sort((a, b) => a.place - b.place);
    drawFact(canvas, {
      image: bigCover(hit.image),
      number: shortCount(hit.daily),
      unit: `plays on ${day}`,
      title: `No. ${hit.place} in ${hit.year}`,
      name: hit.name,
      artist: hit.artist,
      list: five.map((one) => ({ place: one.place, name: one.name, number: shortCount(one.daily), isThis: one.id === hit.id })),
    }).then(() => canvas.toBlob((blob) => isCurrent && blob && setFile(new File([blob], `${hit.name.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}.png`, { type: "image/png" }))), () => {});
    return () => {
      isCurrent = false;
    };
  }, [hit, day, songs]);

  const share = async () => {
    try {
      const whole = { files: [file], text: `${text}\n${window.location.origin}` };
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.(whole)) return await navigator.share(whole);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      setMessage("picture saved");
    } catch (error) {
      if (error.name === "AbortError") return; // They closed the share menu
      setMessage("couldn't share it");
    }
    setTimeout(() => setMessage(null), 2500);
  };
  return (
    <button type="button" onClick={share} disabled={!file}>
      <span aria-live="polite">{message ?? "share this"}</span>
      <Arrow />
    </button>
  );
}
