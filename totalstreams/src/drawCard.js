// Draws the visitor's taste as a picture to post: their top artist's photo, then their numbers.
export const WIDTH = 1080;
export const HEIGHT = 1350;
const PHOTO = 800; // How far down the photo goes
const EDGE = 60;
const INK = "#2f2f2f";
const MONO = '"Roboto Mono", monospace';
const RAINBOW = ["#d68533", "#c53b2e", "#bb358a", "#6e40c2", "#2177b8", "#21a918"];

const load = (url) =>
  new Promise((resolve) => {
    if (!url) return resolve(null);
    const image = new Image();
    image.crossOrigin = "anonymous"; // Or the browser won't let the picture be saved
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });

// Fills a box with an image, keeping the top of it, where faces are.
const fill = (pen, image, x, y, width, height) => {
  const scale = Math.max(width / image.width, height / image.height);
  const [w, h] = [width / scale, height / scale];
  pen.drawImage(image, (image.width - w) / 2, (image.height - h) * 0.25, w, h, x, y, width, height);
};

// Writes text as big as fits, up to `size`, then shortens it. Returns its size.
const write = (pen, text, x, y, { size, least = size, width = WIDTH, weight = 400, font = MONO, color = INK, spacing = 0, align = "left" }) => {
  let now = size;
  const set = () => {
    pen.font = `${weight} ${now}px ${font}`;
    pen.letterSpacing = `${spacing * now}px`;
  };
  set();
  while (now > least && pen.measureText(text).width > width) {
    now -= 2;
    set();
  }
  let shown = text;
  while (shown.length > 1 && pen.measureText(shown).width > width) shown = `${shown.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
  pen.fillStyle = color;
  pen.textAlign = align;
  pen.fillText(shown, x, y);
  return now;
};
const TITLE = { font: "Inter, sans-serif", weight: 600, spacing: -0.06 };

export default async function drawCard(canvas, { name, artists, level, total, songs }) {
  const [images] = await Promise.all([
    Promise.all(artists.slice(0, 5).map(({ image }) => load(image))),
    ...["600 100px Inter", "800 100px Inter", "400 30px 'Roboto Mono'"].map((font) => document.fonts.load(font)),
  ]);
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#f1f1f1";
  pen.fillRect(0, 0, WIDTH, HEIGHT);

  const main = images.find(Boolean);
  pen.fillStyle = "#888";
  pen.fillRect(0, 0, WIDTH, PHOTO);
  if (main) fill(pen, main, 0, 0, WIDTH, PHOTO);
  const shade = pen.createLinearGradient(0, PHOTO * 0.45, 0, PHOTO);
  shade.addColorStop(0, "rgb(0 0 0 / 0%)");
  shade.addColorStop(1, "rgb(0 0 0 / 68%)");
  pen.fillStyle = shade;
  pen.fillRect(0, 0, WIDTH, PHOTO);
  write(pen, (name || "My taste").toUpperCase(), EDGE - 6, PHOTO - 48, { ...TITLE, size: 190, least: 84, width: WIDTH - 2 * EDGE, color: "#fff" });

  // The artists on the left
  const top = PHOTO + 78;
  const middle = 590;
  write(pen, "TOP ARTISTS", EDGE, top, { size: 24 });
  artists.slice(0, 5).forEach((artist, index) => {
    const y = top + 62 + index * 56;
    write(pen, String(index + 1).padStart(2, "0"), EDGE, y, { size: 30, weight: 400, color: "#777" });
    write(pen, artist.name, EDGE + 62, y, { ...TITLE, spacing: -0.04, size: 38, least: 30, width: middle - EDGE - 62 - 40 });
  });

  // Their taste on the right, or more faces when there are no songs to tell it from
  if (level) {
    write(pen, "TASTE", middle, top, { size: 24 });
    write(pen, level.name, middle, top + 84, { ...TITLE, weight: 800, size: 86, least: 50, width: WIDTH - EDGE - middle });
    write(pen, `${songs} SONGS, STREAMED`, middle, top + 176, { size: 24 });
    write(pen, total.toLocaleString("en-US"), middle, top + 238, { ...TITLE, weight: 800, size: 62, least: 34, width: WIDTH - EDGE - middle, color: "#4c8a12" });
    write(pen, "Spotify streams", middle, top + 280, { size: 20, weight: 400 });
  } else {
    const faces = images.slice(1).filter(Boolean).slice(0, 4);
    const size = (WIDTH - EDGE - middle - 14) / 2;
    const height = faces.length > 2 ? 146 : 306;
    faces.forEach((face, index) => fill(pen, face, middle + (index % 2) * (size + 14), top - 22 + Math.floor(index / 2) * 160, size, height));
  }

  const line = pen.createLinearGradient(EDGE, 0, WIDTH - EDGE, 0);
  RAINBOW.forEach((color, index) => line.addColorStop(index / (RAINBOW.length - 1), color));
  pen.fillStyle = line;
  pen.fillRect(EDGE, HEIGHT - 104, WIDTH - 2 * EDGE, 4);
  write(pen, "WHAT'S YOURS?", EDGE, HEIGHT - 48, { size: 24 });
  write(pen, window.location.host, WIDTH - EDGE, HEIGHT - 48, { size: 24, weight: 400, align: "right" });
}

// A game's score as a square picture: a cover from each matchup, grey where it was missed, then the score.
export async function drawScore(canvas, { title, score, note, tiles }) {
  const [images] = await Promise.all([
    Promise.all(tiles.map(({ image }) => load(image))),
    ...["600 100px Inter", "400 30px 'Roboto Mono'"].map((font) => document.fonts.load(font)),
  ]);
  const across = 5;
  const size = WIDTH / across;
  canvas.width = WIDTH;
  canvas.height = WIDTH;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#f1f1f1";
  pen.fillRect(0, 0, WIDTH, WIDTH);
  for (let index = 0; index < across * 2; index += 1) {
    const [x, y] = [(index % across) * size, Math.floor(index / across) * size];
    pen.fillStyle = index % 2 ? "#dedede" : "#e6e6e6";
    pen.fillRect(x, y, size, size);
    if (!images[index]) continue;
    fill(pen, images[index], x, y, size, size);
    if (tiles[index].isRight) continue;
    // Grey, on any browser
    pen.globalCompositeOperation = "saturation";
    pen.fillStyle = "#808080";
    pen.fillRect(x, y, size, size);
    pen.globalCompositeOperation = "source-over";
    pen.fillStyle = "rgb(241 241 241 / 62%)";
    pen.fillRect(x, y, size, size);
  }
  const top = size * 2;
  write(pen, `WHICH HAS MORE STREAMS?  ${title.toUpperCase()}`, EDGE, top + 76, { size: 28, least: 20, width: WIDTH - 2 * EDGE });
  write(pen, score, EDGE - 12, top + 350, { ...TITLE, size: 310, least: 180, width: WIDTH - 2 * EDGE });
  write(pen, note, EDGE, top + 420, { size: 34, least: 24, width: WIDTH - 2 * EDGE, color: "#4c8a12" });
  const line = pen.createLinearGradient(EDGE, 0, WIDTH - EDGE, 0);
  RAINBOW.forEach((color, index) => line.addColorStop(index / (RAINBOW.length - 1), color));
  pen.fillStyle = line;
  pen.fillRect(EDGE, WIDTH - 104, WIDTH - 2 * EDGE, 4);
  write(pen, "CAN YOU BEAT IT?", EDGE, WIDTH - 48, { size: 26 });
  write(pen, `${window.location.host}/game`, WIDTH - EDGE, WIDTH - 48, { size: 24, align: "right" });
}

// One fact about the year as a picture: who it's about, their number across them, and the five it was between.
export async function drawFact(canvas, { image, number, unit, name, artist, title, list }) {
  const [main] = await Promise.all([load(image), ...["600 100px Inter", "400 30px 'Roboto Mono'"].map((font) => document.fonts.load(font).catch(() => {}))]); // Another font will do
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#3a3a3a";
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  if (main) fill(pen, main, 0, 0, WIDTH, WIDTH);
  const shade = pen.createLinearGradient(0, 260, 0, WIDTH);
  shade.addColorStop(0, "rgb(22 22 22 / 0%)");
  shade.addColorStop(1, "rgb(22 22 22 / 100%)");
  pen.fillStyle = shade;
  pen.fillRect(0, 0, WIDTH, WIDTH);
  pen.fillStyle = "rgb(22 22 22)";
  pen.fillRect(0, WIDTH, WIDTH, HEIGHT - WIDTH);

  const inside = WIDTH - 2 * EDGE;
  write(pen, number, EDGE - 14, 700, { ...TITLE, size: 400, least: 200, width: 600, color: "#fff" });
  write(pen, `${unit}, ${title}`, EDGE, 764, { size: 34, least: 24, width: inside, color: "#fff" });
  write(pen, name, EDGE - 3, 866, { ...TITLE, size: 84, least: 48, width: inside, color: "#fff" });
  if (artist) write(pen, artist, EDGE, 916, { size: 32, width: inside, color: "#d0d0d0" });

  list.forEach((one, index) => {
    const y = 994 + index * 50;
    const color = one.isThis ? "#a5dc4c" : "#fff";
    write(pen, String(index + 1), EDGE, y, { size: 28, color });
    write(pen, one.name, EDGE + 52, y, { ...TITLE, spacing: -0.03, size: 34, width: inside - 52 - 180, color });
    write(pen, one.number, WIDTH - EDGE, y, { size: 32, align: "right", color });
  });

  const line = pen.createLinearGradient(EDGE, 0, WIDTH - EDGE, 0);
  RAINBOW.forEach((color, index) => line.addColorStop(index / (RAINBOW.length - 1), color));
  pen.fillStyle = line;
  pen.fillRect(EDGE, HEIGHT - 104, inside, 4);
  write(pen, "DID YOU KNOW?", EDGE, HEIGHT - 48, { size: 24, color: "#fff" });
  write(pen, window.location.host, WIDTH - EDGE, HEIGHT - 48, { size: 24, align: "right", color: "#fff" });
}
