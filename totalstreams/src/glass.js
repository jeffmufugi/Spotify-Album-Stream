// The bend at the edge of the menu's and the player's glass. Each pixel of this picture says how far the page behind it
// shifts: not at all in the middle, and more and more towards the rim, like a thick lens.
const EDGE = 20; // How far in from the rim the page bends
const made = new Map(); // The last few sizes, as every page draws its own menu

// Only Chrome and its relatives can bend what's behind an element. Others get frosted glass.
export const canBend = "userAgentData" in navigator;

// Without a `radius` its ends are round.
export function drawBend(width, height, radius = height / 2) {
  const key = `${width}x${height}x${radius}`;
  if (made.has(key)) return made.get(key);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const picture = context.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // How far it is from the rim, and which way that is
      const fromX = x + 0.5 - width / 2;
      const fromY = y + 0.5 - height / 2;
      const pastX = Math.abs(fromX) - (width / 2 - radius);
      const pastY = Math.abs(fromY) - (height / 2 - radius);
      const isCorner = pastX > 0 && pastY > 0;
      const distance = isCorner ? Math.hypot(pastX, pastY) : Math.max(pastX, pastY);
      const depth = Math.min(Math.max((distance - radius + EDGE) / EDGE, 0), 1);
      const towardsX = Math.sign(fromX) * (isCorner ? pastX / distance : Number(pastX > pastY));
      const towardsY = Math.sign(fromY) * (isCorner ? pastY / distance : Number(pastX <= pastY));
      const bend = 1 - Math.sqrt(1 - depth * depth); // The curve of a round edge
      const at = (y * width + x) * 4;
      picture.data[at] = 128 - towardsX * bend * 127;
      picture.data[at + 1] = 128 - towardsY * bend * 127;
      picture.data[at + 2] = 128;
      picture.data[at + 3] = 255;
    }
  }
  context.putImageData(picture, 0, 0);
  if (made.size > 20) made.clear(); // While a window is being resized
  made.set(key, canvas.toDataURL());
  return made.get(key);
}
