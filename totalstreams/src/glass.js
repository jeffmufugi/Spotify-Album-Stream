// The bend at the edge of the menu's glass. Each pixel of this picture says how far the page behind it
// shifts: not at all in the middle, and more and more towards the rim, like a thick lens.
const EDGE = 20; // How far in from the rim the page bends
let made = { key: "", url: "" }; // Every page draws its own menu, at the same size

// Only Chrome and its relatives can bend what's behind an element. Others get frosted glass.
export const canBend = "userAgentData" in navigator;

export function drawBend(width, height) {
  const key = `${width}x${height}`;
  if (made.key === key) return made.url;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const picture = context.createImageData(width, height);
  const radius = height / 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // From the nearest point on the oval's middle line
      const alongX = x + 0.5 - Math.min(Math.max(x + 0.5, radius), width - radius);
      const alongY = y + 0.5 - radius;
      const distance = Math.hypot(alongX, alongY) || 1;
      const depth = Math.min(Math.max((distance - (radius - EDGE)) / EDGE, 0), 1);
      const bend = 1 - Math.sqrt(1 - depth * depth); // The curve of a round edge
      const at = (y * width + x) * 4;
      picture.data[at] = 128 - (alongX / distance) * bend * 127;
      picture.data[at + 1] = 128 - (alongY / distance) * bend * 127;
      picture.data[at + 2] = 128;
      picture.data[at + 3] = 255;
    }
  }
  context.putImageData(picture, 0, 0);
  made = { key, url: canvas.toDataURL() };
  return made.url;
}
