// Reads YouTube's public video lists, which need no key. Each has up to 15 videos with their views.
const decode = (text) =>
  text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

// A channel's lists, both without its Shorts.
export const latestOf = (channel) => channel.replace(/^UC/, "UULF");
export const popularOf = (channel) => channel.replace(/^UC/, "UULP");

// The lists fail quickly but often. Asking too often makes them fail more.
const fetchList = async (list, tries) => {
  const response = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${list}`, {
    signal: AbortSignal.timeout(2500),
  }).catch(() => null);
  if (response?.ok) return response.text();
  if (tries === 1) throw new Error(`YouTube answered ${response?.status ?? "nothing"} for ${list}`);
  await new Promise((resolve) => setTimeout(resolve, 250));
  return fetchList(list, tries - 1);
};

export const fetchVideos = async (list, tries = 8) =>
  (await fetchList(list, tries))
    .split("<entry>")
    .slice(1)
    .map((entry) => ({
      id: entry.match(/<yt:videoId>([\w-]{11})</)?.[1],
      title: decode(entry.match(/<title>(.*?)<\/title>/)?.[1] ?? ""),
      channel: decode(entry.match(/<name>(.*?)<\/name>/)?.[1] ?? ""),
      channelId: entry.match(/<yt:channelId>(UC[\w-]{22})</)?.[1],
      published: entry.match(/<published>(.*?)</)?.[1],
      views: Number(entry.match(/views="(\d+)"/)?.[1]) || 0,
    }))
    .filter(({ id, title }) => id && title);
