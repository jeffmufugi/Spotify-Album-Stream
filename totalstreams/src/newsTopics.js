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
  "horoscope", "crossword", "quiz", "K-pop", "acting debut", "NFL", "NBA", "sneaker", "sneakers", "Nike", "NOCTA", "Mayweather", "capsule", "lookbook",
];

// The only sites stories come from. Each one uses a request per refresh.
// Currents doesn't carry XXL, HotNewHipHop, HipHopDX, Rap-Up, The Source or Vibe.
export const SITES = [
  "complex.com", "allhiphop.com", "rollingstone.com", "billboard.com", "nme.com", "hypebeast.com", "pitchfork.com", "stereogum.com",
];

// Sites that are all about hip hop, so everything on them counts unless a word above blocks it.
export const HIP_HOP_SITES = ["allhiphop.com"];

// The most stories to show about one artist at a time.
export const PER_ARTIST = 2;
