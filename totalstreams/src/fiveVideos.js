import { artistOf } from "./youtube.js";

// Five videos a day to call "worth it" or "skip it", and a reason to press play, from real numbers.
export const A_DAY = 5;
const FEWEST_VOTES = 10; // Fewer than this say little
const HOUR = 60 * 60 * 1000;

const short = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 });
const sayViews = (views) => (views >= 1e9 ? `${short.format(views / 1e9)} billion` : views >= 1e6 ? `${short.format(views / 1e6)} million` : short.format(views));

export const whyWatch = ({ views = 0, published }, now = Date.now()) => {
  const hours = (now - new Date(published)) / HOUR;
  const days = Math.max(1, Math.round(hours / 24));
  const time = days === 1 ? "a day" : `${days} days`;
  if (hours < 30) return views >= 1e5 ? `${sayViews(views)} views on day one.` : "Just out. You’re early.";
  if (views >= 1e5) return `${sayViews(views)} views in ${time}.`;
  return views > 0 ? `Only ${sayViews(views)} views in ${time}. Hidden gem?` : `Out for ${time}.`;
};

// The server's best first, each artist once, without the ones they called before.
export const pickFive = (videos, called) => {
  const seen = new Set();
  return videos
    .filter((video) => {
      const artist = artistOf({ title: video.title, channel: video.show }).toLowerCase();
      if (called.includes(video.id) || seen.has(artist)) return false;
      seen.add(artist);
      return true;
    })
    .slice(0, A_DAY);
};

// How many of a hundred say it's worth it, or null when too few said anything.
export const shareOf = (votes) => {
  const { worth = 0, skip = 0 } = votes ?? {};
  return worth + skip < FEWEST_VOTES ? null : Math.round((worth / (worth + skip)) * 100);
};

// The one most say to watch, once enough people called some.
export const winnerOf = (videos, votes) =>
  videos
    .map((video) => ({ video, share: shareOf(votes[video.id]) }))
    .filter(({ share }) => share >= 50)
    .sort((a, b) => b.share - a.share)[0] ?? null;
