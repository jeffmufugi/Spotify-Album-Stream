// What a trending number means in the music business: ten facts a list, one a slide, none of them twice.
// They're about 2025 and the whole world, unless they say otherwise. All are from these reports, Spotify's by default.
export const SOURCES = [
  ["Spotify", "https://loudandclear.byspotify.com/"],
  ["Luminate", "https://luminatedata.com/wp-content/uploads/2026/01/2025-Year-End-Music-Report-1.2026.pdf"],
  ["IFPI", "https://www.ifpi.org/global-music-report-2026-global-recorded-music-revenues-grow-6-4-as-record-companies-drive-innovation/"],
  ["RIAA", "https://www.riaa.com/wp-content/uploads/2026/03/RIAA-Year-End-Revenue-2025.pdf"],
];

const PER_STREAM = [0.003, 0.005]; // The album pages' range (see AlbumStats.jsx)
const rough = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 });
const UNITS = [["hours", 1 / 24, 48], ["days", 1, 100], ["months", 30.44, 24], ["years", 365.25, Infinity]];
const span = (days) => {
  const [unit, size] = UNITS.find(([, length, most]) => days / length < most);
  return `${Math.max(2, Math.round(days / size))} ${unit}`;
};

// `day` is the song's streams on the latest day.
export const GLOBAL_FACTS = [
  // Always under the day's number one. Luminate, page 14.
  () => "About 106,000 new songs reach streaming every day. This one beat them all, and every older song too.",
  // Luminate, pages 15 and 16: 549,000 of 253 million songs got a million. The ones from 1 to 50 million have 49.4% of
  // all streams, and the ones above have at least another 19%, counting each at the bottom of its tier.
  (day) => `Just 0.2% of songs get over two thirds of all streams. The bar is a million a year. This gets that in ${span(1e6 / day)}.`,
  (day) => `One day like this pays roughly $${PER_STREAM.map((rate) => rough.format(day * rate)).join(" to $")}, split between label, artist and writers.`,
  () => "More than 80% of the artists who made $1 million on Spotify in 2025 did it without a top 50 hit.",
  // Luminate, page 15
  (day) => `Only 29 songs got a billion streams in 2025. At this pace, this one would take ${span(1e9 / day)}.`,
  () => "Two years after their debut, artists make over half their Spotify money outside their own country, on average.",
  // IFPI, for what it is now
  () => "Piracy cut the music business from $24 billion in 1999 to $13 billion in 2014. It's now at $31.7 billion.",
  () => "In the CD days, the top 50 artists made 25% of US sales. On Spotify today, they get just 12% of streams.",
  () => "Songs in 16 languages reached Spotify's global top 50 in 2025, more than double the number in 2020.",
  () => "About 13 million people have put a song on Spotify. Around 13,800 artists made $100,000 there in 2025.",
];

export const US_FACTS = [
  // RIAA: https://www.riaa.com/gold-platinum/about-awards/
  (day) => `Platinum means a million sales, and 150 US streams count as one. At this pace, this takes ${span(1.5e8 / day)}.`,
  // Luminate, pages 11 and 24: newer ones got 334 billion of 1.4 trillion.
  () => "About 3 in 4 US streams go to songs more than 18 months old. New music fights over the rest.",
  () => "Ten years ago, only one artist made $10 million a year on Spotify. Now more than 80 do.",
  // RIAA
  () => "Of every dollar US recorded music makes, 82 cents comes from streaming. Paid plans alone bring in 55.",
  () => "Getting 1% of the plays from 1% of Spotify's listeners is enough to make $1 million a year.",
  // Luminate, page 19
  () => "1 in 4 US streams is R&B or hip-hop, more than any other genre. Rock comes second.",
  // RIAA
  () => "US vinyl passed $1 billion in 2025 after 19 years of growth. That's nearly half of all vinyl money worldwide.",
  (day) => `Diamond, the top US award, takes 10 million sales or 1.5 billion streams. At this pace, that's ${span(1.5e9 / day)}.`,
  () => "The 10,000th biggest artist on Spotify made $147,000 there in 2025. In 2017, that spot made $34,000.",
  // RIAA
  () => "The US has 106.5 million paid music subscriptions. That's about one for every three people.",
];

export const ALBUM_FACTS = [
  // Billboard's rule since January 2026. For 2027 it only changes how much free streams count.
  () => "On Billboard's album chart, 1,000 paid US streams count as one album sold. Free streams count for less.",
  // Luminate, page 14
  () => "Major labels put out under 4% of the new songs that reach streaming. Independents put out the rest.",
  () => "The 100,000th biggest artist on Spotify made $7,300 there in 2025. In 2015, that spot made about $350.",
  () => "There's no set price per stream. Artists get a share: one in every million streams made $11,000 in 2025.",
  () => "Spotify paid out more than $11 billion in 2025. About half went to independent artists and labels.",
  () => "Writers get paid separately from singers. Spotify paid the writing side about $5 billion in two years.",
  // Luminate, page 4
  () => "Taylor Swift set the US first week record in 2025: over 4 million album units for The Life of a Showgirl.",
  () => "About two thirds of what Spotify makes from music gets paid out. What an artist sees depends on their deal.",
  () => "Of artists who debuted in the last ten years, those who began without a label make over half the royalties.",
  () => "8 in 10 artists who passed $100,000 a year on Spotify in 2022 have stayed above it every year since.",
];
