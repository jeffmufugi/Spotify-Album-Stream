import { useEffect, useState } from "react";

const SIZE = 32; // the cover is shrunk to this many pixels before its colors are counted
const HUE_GROUPS = 12;

const toHsl = (r, g, b) => {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const range = max - min;
  const light = (max + min) / 2;
  if (!range) return [0, 0, light];
  const [red, green, blue] = [r / 255, g / 255, b / 255];
  const hue =
    max === red ? ((green - blue) / range + 6) % 6 : max === green ? (blue - red) / range + 2 : (red - green) / range + 4;
  return [hue * 60, range / (1 - Math.abs(2 * light - 1)), light];
};

// The cover's two strongest colors, softened to sit behind dark text.
// Covers with almost no color, such as black and white ones, give light greys.
export const pickColors = (pixels) => {
  const groups = Array.from({ length: HUE_GROUPS }, () => ({ weight: 0, x: 0, y: 0, saturation: 0 }));
  for (let i = 0; i < pixels.length; i += 4) {
    const [hue, saturation, light] = toHsl(pixels[i], pixels[i + 1], pixels[i + 2]);
    // How colorful it looks: near-black and near-white pixels barely count.
    const weight = saturation * (1 - Math.abs(2 * light - 1));
    if (weight < 0.08) continue;
    const group = groups[Math.floor(hue / (360 / HUE_GROUPS)) % HUE_GROUPS];
    group.weight += weight;
    group.x += Math.cos((hue * Math.PI) / 180) * weight;
    group.y += Math.sin((hue * Math.PI) / 180) * weight;
    group.saturation += saturation * weight;
  }

  const [first, second] = groups.sort((a, b) => b.weight - a.weight);
  if (first.weight < (pixels.length / 4) * 0.01) return ["hsl(0 0% 80%)", "hsl(0 0% 86%)"];
  const soften = ({ weight, x, y, saturation }) => {
    const hue = Math.round((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    return `hsl(${hue} ${Math.round(Math.min(Math.max(saturation / weight, 0.55), 0.8) * 100)}% 78%)`;
  };
  return [soften(first), soften(second.weight > first.weight * 0.12 ? second : first)];
};

// Resolves to null when the image can't be read, which simply leaves the page plain.
export const readColors = async (url) => {
  try {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0, SIZE, SIZE);
    return pickColors(context.getImageData(0, 0, SIZE, SIZE).data);
  } catch {
    return null;
  }
};

export default function useArtColors(url) {
  const [found, setFound] = useState(null);

  useEffect(() => {
    if (!url) return;
    let current = true;
    readColors(url).then((colors) => current && setFound({ url, colors }));
    return () => {
      current = false;
    };
  }, [url]);

  return found && found.url === url ? found.colors : null;
}
