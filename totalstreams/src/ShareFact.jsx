import { useEffect, useState } from "react";
import { bigCover } from "./api";
import Arrow from "./Arrow";
import { drawFact } from "./drawCard";
import { sayFact } from "./yearFacts";

// One fact as a picture to post. Phones open their share menu with it, and computers save it.
export default function ShareFact({ question, item, year }) {
  const [file, setFile] = useState(null); // Made ahead, as phones only open their share menu right after a tap
  const [message, setMessage] = useState(null);
  const text = sayFact(question, item, year);

  useEffect(() => {
    let isCurrent = true;
    const canvas = document.createElement("canvas");
    drawFact(canvas, {
      image: bigCover(item.image),
      number: question.show(item),
      unit: [question.label?.(item), question.unit].filter(Boolean).join(" "),
      name: item.name ?? item.artist,
      artist: item.name && item.artist,
      title: `US, ${year}`,
      list: question.list.map((one) => ({ name: one.name ?? one.artist, number: question.show(one), isThis: one === item })),
    }).then(() => canvas.toBlob((blob) => isCurrent && blob && setFile(new File([blob], `${year}-in-numbers.png`, { type: "image/png" }))), () => {});
    return () => {
      isCurrent = false;
    };
  }, [question, item, year]);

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
