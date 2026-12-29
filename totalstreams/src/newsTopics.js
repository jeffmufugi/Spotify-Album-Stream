// Controls what the news page shows. Edit these lists to change it.

// Stories are searched for by genre…
export const GENRES = ["hip hop", "hip-hop", "rapper", "rappers", "rap album", "rap song", "rap music", "mixtape"];

// …and by artist. Naming one of these in the headline moves a story up.
export const ARTISTS = [
  "Drake", "Kendrick Lamar", "Travis Scott", "Kanye West", "J. Cole", "Tyler, the Creator", "Playboi Carti", "Metro Boomin", "21 Savage",
  "Lil Baby", "Lil Wayne", "Lil Uzi Vert", "Lil Durk", "Gunna", "Young Thug", "Don Toliver", "A$AP Rocky", "Nicki Minaj", "Cardi B",
  "Megan Thee Stallion", "Doechii", "Doja Cat", "GloRilla", "Latto", "Ice Spice", "Eminem", "Jay-Z", "Nas", "Snoop Dogg", "Dr. Dre", "50 Cent",
  "Pusha T", "Clipse", "Baby Keem", "NBA YoungBoy", "Central Cee", "Yeat", "Jeezy", "Rick Ross", "Tupac",
  "Big Sean", "Wiz Khalifa", "Migos", "Quavo", "Rich The Kid", "Ken Carson", "Chance the Rapper", "Lil Yachty", "Denzel Curry", "MF DOOM",
];

// Words that make a story about the music itself.
export const MUSIC_WORDS = [
  "music", "album", "albums", "single", "song", "songs", "track", "mixtape", "EP", "tour", "concert", "festival", "music video", "Billboard", "Hot 100",
  "chart", "charts", "No. 1", "Grammy", "Grammys", "streams", "Spotify", "release", "releases", "drops", "collab", "diss track", "verse", "headline",
];

// Stories with any of these in the headline are left out.
export const BLOCKED_WORDS = [
  "Masked Singer", "divorce", "wedding", "split", "baby mama", "dating", "girlfriend", "boyfriend", "outfit", "jacket", "Knicks", "net worth", "Broadway",
  "horoscope", "crossword", "football", "Drake Maye", "Bowl Week", "sex", "hot shots", "birthday", "quiz", "K-pop", "acting debut", "NFL", "NBA", "sneaker", "sneakers", "Nike", "NOCTA", "Mayweather", "capsule", "lookbook",
];

// The only sites stories come from. Each one uses a request per refresh.
// Currents doesn't carry XXL, HotNewHipHop, HipHopDX, Rap-Up, The Source, Vibe or GQ.
export const SITES = [
  "complex.com", "rollingstone.com", "billboard.com", "forbes.com", "nytimes.com", "theguardian.com", "bbc.co.uk", "apnews.com",
  "pitchfork.com", "hypebeast.com", "tmz.com",
];

// From these, only stories that name one of the artists above.
export const ARTIST_ONLY_SITES = ["tmz.com"];

// Shown even when another site has the same story with a photo, as this one can't show its own.
export const ALWAYS_SITES = ["rollingstone.com"];

// YouTube channels in the Watch section, one video each. The id is in the channel page's source.
// A channel drops out while it has posted nothing for a month.
export const SHOWS = [
  { name: "The Breakfast Club", channel: "UChi08h4577eFsNXGd3sxYhw" },
  { name: "Joe Budden", channel: "UC23_r1bpkTWaBltbXsQxysA" },
  { name: "Sway's Universe", channel: "UCuS96jkLKpTaGB_OWnwZV_A" },
  { name: "HOT 97", channel: "UC5RwNJQSINkzIazWaM-lM3Q" },
  { name: "VladTV", channel: "UCg7lal8IC-xPyKfgH4rdUcA" },
  { name: "XXL", channel: "UCbg_UMjlHJg_19SZckaKajg" },
  { name: "Complex", channel: "UCE_--R1P5-kfBzHTca0dsnw" },
  { name: "WorldStarHipHop", channel: "UC-yXuc1__OzjwpsJPlxYUCQ" },
  { name: "The Needle Drop", channel: "UCt7fwAhXDy3oNFTAzF2o8Pw" },
  { name: "Dead End Hip Hop", channel: "UCwNzLpk33dblyY2Gg-SyPxw" },
  { name: "BigQuint Indeed", channel: "UCO_XmNLTsemq7Qn0yVQKfag" },
  { name: "DJ Akademiks", channel: "UCs06q9pyRn8d8xy0NgzKPrA" },
];

// The most stories to show about one artist at a time.
export const PER_ARTIST = 2;
