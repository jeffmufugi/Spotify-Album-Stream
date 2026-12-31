import { songKey } from "./appleMusic.js";

// Mostly a still picture with the song.
export const isStill = (title) => /\b(audio|lyrics?|visuali[sz]er)\b/i.test(title);

// "Drake - Take Care (Official Video) ft. Rihanna" is "Take Care ft. Rihanna" by "Drake".
const DASH = /\s[-–—]\s+/;
export const songOf = (title) =>
  title
    .replace(new RegExp(`^.*?${DASH.source}`), "")
    .replace(/\s*[([][^)\]]*\b(official|oficial|video|audio|visuali[sz]er|lyrics?|explicit|4k|hd)\b[^)\]]*[)\]]/gi, "")
    .trim() || title;
export const artistOf = ({ title, channel }) =>
  DASH.test(title) ? title.split(DASH)[0].trim() : channel.replace(/VEVO$/i, "");
export const withoutGuests = (name) => name.replace(/\s+([([])?(ft|feat)\b.*?([)\]]|$)/i, "").trim() || name;
// What a video and its song have in common.
export const keyOf = (name) => songKey(withoutGuests(name));

// YouTube's sharpest thumbnail. It answers with a tiny grey picture when a video has none.
export const findThumbnail = (id) =>
  new Promise((resolve) => {
    const url = (size) => `https://i.ytimg.com/vi/${id}/${size}.jpg`;
    const fallback = () => resolve(url("hqdefault"));
    const picture = new Image();
    picture.onload = () => (picture.naturalWidth > 200 ? resolve(picture.src) : fallback());
    picture.onerror = fallback;
    setTimeout(fallback, 3000);
    picture.src = url("maxresdefault");
  });

// Adds a video's link and picture.
export const withPicture = async (video) => ({
  ...video,
  url: `https://www.youtube.com/watch?v=${video.id}`,
  image: await findThumbnail(video.id),
});
