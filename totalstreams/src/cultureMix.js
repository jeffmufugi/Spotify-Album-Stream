import { rotate } from "./rotation.js";

const LEADERS = 3; // The biggest stories take turns on top

// Something to play or open right there, with a picture to slide past. Sad news isn't.
export const isInteractive = ({ media, image, isSerious }) => Boolean((media?.video || media?.post) && image && !isSerious);

// A new video among the stories
export const fromVideo = ({ id, title, show, views, published }) => ({
  id,
  isVideo: true,
  url: `https://www.youtube.com/watch?v=${id}`,
  title,
  site: show,
  show,
  description: views > 0 ? `${views.toLocaleString("en-US")} views so far.` : "",
  image: `https://i.ytimg.com/vi/${id}/hq720.jpg`,
  published,
  media: { video: { id, title } },
});

// What Culture slides through: news and new videos take turns, and the ones opened before (`opened` are links) go last.
export const mixStories = (stories, videos, turn, opened) => {
  const news = stories.filter(isInteractive);
  const shown = new Set(news.map(({ media }) => media.video?.id)); // Not the same video twice
  const led = [...rotate(news.slice(0, LEADERS), turn), ...news.slice(LEADERS)];
  const clips = videos.filter(({ id }) => !shown.has(id)).map(fromVideo);
  const mixed = Array.from({ length: Math.max(led.length, clips.length) }, (_, at) => [led[at], clips[at]]).flat().filter(Boolean);
  return mixed.toSorted((a, b) => opened.includes(a.url) - opened.includes(b.url));
};
