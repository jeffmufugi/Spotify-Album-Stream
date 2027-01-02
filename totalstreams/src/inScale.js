// What the number on each trending slide means: a line worked out from that number, a different kind for each of
// the ten slides in a list. Facts about the music business are from these reports on 2025.
export const SOURCES = [
  ["Spotify", "https://loudandclear.byspotify.com/"],
  ["Luminate", "https://luminatedata.com/wp-content/uploads/2026/01/2025-Year-End-Music-Report-1.2026.pdf"],
  ["the RIAA", "https://www.riaa.com/wp-content/uploads/2026/03/RIAA-Year-End-Revenue-2025.pdf"],
];

const DAY = 24 * 60 * 60 * 1000;
const PER_STREAM = [0.003, 0.005]; // The album pages' range (see AlbumStats.jsx), and its middle where one number is needed
const MIDDLE = 0.004;
const AVERAGE = 20_000; // A song's streams in a year: 5.1 trillion for 253 million songs (Luminate, pages 10 and 15)

const digits = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 });
const words = new Intl.NumberFormat("en-US", { notation: "compact", compactDisplay: "long", maximumSignificantDigits: 2 });
const about = (value) => (value < 1e6 ? digits : words).format(value); // "5,900", "1.1 billion"
const whole = (value) => Math.round(value).toLocaleString("en-US");
const pay = (streams) => `$${PER_STREAM.map((rate) => about(streams * rate)).join(" to $")}`;
const UNITS = [["minutes", 1 / 1440, 100], ["hours", 1 / 24, 48], ["days", 1, 100], ["months", 30.44, 24], ["years", 365.25, Infinity]];
const span = (days) => {
  const [unit, size] = UNITS.find(([, length, most]) => days / length < most);
  return `${about(Math.max(2, Math.round(days / size)))} ${unit}`;
};
// How many a thing gets of another: "7 plays for every one of them", or "one play for every 3 of them"
const forEach = (ratio, things) => (ratio >= 1.5 ? `${about(ratio)} plays for every one of ${things}` : `one play for every ${about(Math.max(1, 1 / ratio))} of ${things}`);

// How many of the 253 million songs got at least so many streams in 2025 (Luminate, pages 15 and 16)
const TIERS = [
  [1e9, "a billion", "just 29"],
  [5e8, "500 million", "about 220"],
  [1e8, "100 million", "about 5,000"],
  [5e7, "50 million", "about 12,000"],
  [1e7, "10 million", "about 71,000"],
  [1e6, "a million", "about 550,000"],
  [1e5, "100,000", "about 2.9 million"],
  [1e3, "1,000", "about 29 million"],
];
const songsWith = (streams) => {
  const [, mark, count] = TIERS.find(([least]) => streams >= least);
  return `Of 253 million songs, ${count} got ${mark} in 2025.`;
};
// Spotify's own counts: 13 million people have put a song on it, and how many made at least so much there in 2025
const artistsWith = (count, dollars) => `Of 13 million artists on Spotify, about ${count} made ${dollars} in 2025.`;

// `day` is the song's streams worldwide on the latest day.
export const GLOBAL_LINES = [
  // Always the day's number one
  (day) => `Nothing on Spotify was played more that day. That's ${about(day / 86400)} plays every second, all day and all night.`,
  (day) => `${songsWith(1e6)} This one got there in ${span(1e6 / day)}.`,
  // https://support.spotify.com/us/artists/article/how-we-count-streams/
  (day) => `A play counts after 30 seconds. Add them up, and people gave it at least ${whole(Math.floor((day * 30) / 86400))} days in just one.`,
  (day) => `${artistsWith("1,500", "$1 million")} This one song gets there in ${span(1e6 / MIDDLE / day)}.`,
  (day) => {
    const year = Number((day * 365).toPrecision(2));
    return `A year of days like this would be ${about(year)} plays. ${songsWith(year)}`;
  },
  // 10,168,008 people: https://time.com/7199590/taylor-swift-eras-tour-final-numbers
  (day) => `It took the Eras Tour 21 months to play to 10 million people. This song gets that many plays in ${span(10_168_008 / day)}.`,
  // https://www.history.com/news/woodstock-memorable-moments
  (day) => `Woodstock drew about 400,000 people and became a legend. This song draws that many plays every ${span(400_000 / day)}.`,
  // Luminate, page 14
  (day) => `About 106,000 new songs come out every day. Split this one's day between them and they'd get ${about(day / 106_000)} plays each.`,
  // Luminate, page 15. It takes about five seconds to read.
  (day) => `Of 253 million songs, 120 million got 10 plays or fewer in 2025. This got about ${about((day / 86400) * 5)} while you read that.`,
  (day) => `${artistsWith("100,000", "$7,300")} This song makes that in about ${span(7300 / MIDDLE / day)}.`,
];

// The same, in the US.
export const US_LINES = [
  // https://www.riaa.com/gold-platinum/about-awards/
  (day) => `150 US streams count as one sale. So that's ${about(day / 150)} copies in a day, and at this pace, platinum in ${span(1.5e8 / day)}.`,
  // Luminate, page 11: 1.4 trillion a year. "At least", because that's every service and the song's are only Spotify's.
  (day) => `Americans play about 3.8 billion songs a day. At least 1 in every ${about(1.4e12 / 365 / day)} of those was this one.`,
  // RIAA: 46.8 million in 2025
  (day) => `Americans buy about 128,000 vinyl records a day. This song got ${forEach(day / (46.8e6 / 365), "them")}.`,
  // https://health.clevelandclinic.org/facts-about-the-heart
  (day) => `Your heart beats about 100,000 times a day. America played this song ${about(Math.max(2, Math.round(day / 1e5)))} times for every beat.`,
  (day) => `As 99 cent downloads, this one day would've made $${about(day * 0.99)}. As streams, it's roughly ${pay(day)}.`,
  (day) => `The average song gets about 20,000 plays a year. To match this one day, it'd have had to start in ${new Date().getFullYear() - Math.round(day / AVERAGE)}.`,
  (day) => `${artistsWith("13,800", "$100,000")} US plays alone get it there in ${span(1e5 / MIDDLE / day)}.`,
  (day) => {
    const then = new Date(Date.now() + (1.5e9 / day) * DAY).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    return `Diamond takes 1.5 billion US streams. Starting from zero today, this pace gets there in ${then}.`;
  },
  // Billboard's rule for paid ones. Free ones count for less, so it's "up to".
  (day) => `1,000 paid US streams count as one album sold. In one day, this one song did the work of up to ${about(day / 1000)} albums.`,
  (day) => `It takes about 3 minutes to hear a song. In that time, Americans start this one another ${about((day * 3) / 1440)} times.`,
];

// For an album with too few songs to compare them
const SPARE = ({ total }) => `The average song gets about 20,000 plays a year. It'd take ${about(total / AVERAGE)} of them to match this in one.`;
const FEW = 4;

// They can surprise, but never put an artist down. Each takes the album's { total, tracks, days }: its streams, its songs, and how long it's been out.
export const ALBUM_LINES = [
  ({ total, days }) => `To get there in the ${whole(days)} days it's been out, you'd need ${about(total / days / 24)} plays an hour, day and night.`,
  // The first sound recording that could be played back was made in 1877.
  ({ total, tracks }) => {
    const long = tracks.reduce((sum, { streams, ms }) => sum + streams * ms, 0) / DAY;
    if (long < 200 * 365.25) return null;
    return `Played back to back, ${about(total)} plays is ${span(long)} of music. Recorded sound has only existed for about 150.`;
  },
  ({ total, tracks }) => {
    if (tracks.length < FEW) return null;
    const sorted = tracks.map(({ streams }) => streams).sort((a, b) => b - a);
    let sum = 0;
    const half = sorted.findIndex((streams) => (sum += streams) >= total / 2) + 1;
    if (half === 1) return `One song alone has ${whole((sorted[0] / total) * 100)}% of those plays. That's more than the other ${tracks.length - 1} put together.`;
    return `Half of that comes from ${half} of its ${tracks.length} songs. Music's lopsided: 0.2% of all songs get over two thirds of plays.`;
  },
  ({ total }) => `The US counts 1,500 streams as one album sold. By that math, the world has bought this one ${about(total / 1500)} times.`,
  ({ tracks }) => {
    const most = Math.max(...tracks.map(({ streams }) => streams));
    return `Its biggest song has ${about(most)} plays. ${songsWith(most)}`;
  },
  // The world's 8.2 billion people: https://www.un.org/en/global-issues/population
  ({ total }) => {
    const share = total / 8.2e9;
    if (share >= 1) return "Give every play to a different person and you'd reach everyone alive, with plays to spare.";
    return `Give every play to a different person and you'd reach ${share >= 0.5 ? `${Math.round(share * 100)}% of everyone` : `1 in every ${about(Math.round(1 / share))} people`} alive.`;
  },
  ({ tracks }) => {
    const least = Math.min(...tracks.map(({ streams }) => streams));
    return tracks.length >= FEW && least >= AVERAGE ? `Even its least played song has ${about(least)} plays. ${songsWith(least)}` : null;
  },
  ({ total }) => {
    const paid = total * MIDDLE;
    return `${artistsWith("81,000", "$10,000")} This album made about ${paid >= 2e4 ? `${about(paid / 1e4)} times that` : `$${about(paid)}`}.`;
  },
  ({ total }) => `One play pays half a cent at best. Stack up all of these and it's roughly ${pay(total)}.`,
  ({ total, tracks }) => {
    const each = total / tracks.length;
    if (each < AVERAGE * 2) return null;
    return `That's ${about(each)} plays a song. The average song would need about ${span((each / AVERAGE) * 365.25)} to get that far.`;
  },
];

// For an album whose songs haven't been looked up: the lines that only need its total.
const TOTAL_LINES = [0, 3, 5, 7, 8].map((index) => ALBUM_LINES[index]);
export const totalLine = (index, total, date) =>
  total < AVERAGE * 2 ? null : TOTAL_LINES[index % TOTAL_LINES.length]({ total, days: Math.max(2, Math.round((Date.now() - date) / DAY)) });

// Only the day's number one gets the first line. Further down, the others take turns.
export const songLine = (lines, index, day) => lines[index < lines.length ? index : 1 + ((index - 1) % (lines.length - 1))](day);

export const albumLine = (index, tracks, date) => {
  const total = tracks.reduce((sum, { streams }) => sum + streams, 0);
  if (total < AVERAGE * 2) return null;
  const album = { total, tracks, days: Math.max(2, Math.round((Date.now() - date) / DAY)) };
  return ALBUM_LINES[index % ALBUM_LINES.length](album) ?? SPARE(album);
};
