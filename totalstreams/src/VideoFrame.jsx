// Where each kind of item plays.
export const SOURCES = {
  youtube: {
    player: ({ id }) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`,
  },
  apple: { player: ({ url }) => url.replace("//music.", "//embed.music.") },
  podcast: { player: ({ url }) => `${url.replace("//podcasts.", "//embed.podcasts.")}&theme=light` },
};

export default function VideoFrame({ video }) {
  return (
    <iframe
      src={SOURCES[video.source].player(video)}
      title={video.title}
      allow="autoplay *; encrypted-media *; fullscreen; picture-in-picture"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
    />
  );
}
