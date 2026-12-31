import { topSongs, trending, trendingSongs } from "./charts.json";

// Made-up numbers, to look at the admin page on this computer. Never part of the live site.
const wave = (i, base) => Math.round(base * (1 + 0.35 * Math.sin(i * 0.9) + 0.25 * Math.sin(i * 0.37) + i * 0.012));
const ranked = (list, most) => list.map(([item, label], i) => ({ item, label, n: Math.round(most / (1 + i * 0.45)) }));
const named = (list, toId, kind = (x) => `${x.name} · ${x.artist}`) => list.slice(0, 10).map((x) => [toId(x), kind(x)]);
export default (days) => {
  const daily = Array.from({ length: days }, (_, i) => {
    const visits = wave(i, 40);
    return { day: new Date(Date.now() - (days - 1 - i) * 864e5).toISOString().slice(0, 10), visits, fresh: Math.round(visits * 0.4), views: wave(i + 2, 150), plays: wave(i + 4, 60) };
  });
  const artists = [...new Map(topSongs.map((x) => [x.artistId, x.artist]))].slice(0, 10);
  return {
    since: daily[0].day,
    daily,
    before: { visits: days * 38, fresh: days * 19, views: days * 140, plays: days * 66 },
    top: {
      album: ranked(named(trending, (x) => x.albumId), days * 6),
      artist: ranked(artists, days * 5),
      play: ranked(named(trendingSongs, (x) => x.id), days * 7),
      page: ranked([["discover"], ["album"], ["artist"], ["you"], ["culture"], ["versus"], ["search"]], days * 50),
      source: ranked([["direct"], ["instagram.com"], ["google.com"], ["jeffmufugi.xyz"], ["t.co"]], days * 18),
      open: [{ item: "culture", n: days * 20 }, { item: "video", n: days * 7 }, { item: "story", n: days * 3 }, { item: "podcast", n: days }],
      seen: ["top", "artists", "game", "lane", "race", "tour", "new", "charts", "talk", "thisday", "watch", "listen", "headlines"].map((item, i) => ({ item, n: Math.round(days * (40 - (i % 8) * 4)) })),
      used: [["top", 14], ["artists", 5], ["game", 16], ["lane", 11], ["race", 6], ["tour", 5], ["new", 4], ["charts", 3], ["talk", 15], ["thisday", 12], ["watch", 9], ["listen", 4], ["headlines", 5]].map(([item, n]) => ({ item, n: days * n })),
      device: [{ item: "phone", n: days * 29 }, { item: "computer", n: days * 13 }],
    },
    accounts: { total: 34, fresh: 9, active: 21, friendships: 12 },
    followed: ranked(artists, 18),
    size: 11.4 * 1024 * 1024,
    people: ["Maya", "Dre", "", "Kofi", "Lena"].map((name, i) => ({ id: String(i), email: `sample${i + 1}@example.com`, name, joined: new Date(Date.now() - (i * 4 + 1) * 864e5).toISOString(), seen: new Date(Date.now() - i * 2 * 864e5).toISOString(), finished: i !== 2, artists: 12 - i, songs: 40 - i * 7, playlists: 3, shows: i, friends: 4 - i })),
    emails: [[0.2, 1], [3, 1, 2], [3.1, 1], [26, 0, 1], [50, 3, 4], [98, 2]].map(([hours, who, took], i) => ({ id: i, user_id: String(who), email: `sample${who + 1}@example.com`, kind: i % 2 ? "first" : "sign-in", sent_at: new Date(Date.now() - hours * 36e5).toISOString(), used_at: took ? new Date(Date.now() - hours * 36e5 + took * 6e4).toISOString() : null })),
    lookups: { left: 312, limit: 500, resets: Date.now() + 12 * 864e5, at: Date.now() - 36e5 },
  };
};
