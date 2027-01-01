import timeAgo from "./timeAgo";

const viewCount = new Intl.NumberFormat("en", { notation: "compact" });

export default function VideoByline({ video }) {
  return (
    <span className="np-by">
      <span>{video.show}</span> · {timeAgo(video.published)}
      {video.views && ` · ${viewCount.format(video.views)} views`}
      {video.minutes && ` · ${video.minutes} min`}
      {video.source === "podcast" && video.video && !video.video.isOther && " · on video"}
    </span>
  );
}
