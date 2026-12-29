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

// YouTube channels on the news page, all with clean, designed thumbnails. `count` is how many
// videos each may show. The id is in the channel page's source. A channel drops out while it has
// nothing from the last month. The ones marked `artistsOnly` also cover other things, so they
// only show videos that name an artist from ARTISTS or VIDEO_ARTISTS.
// `allMusic` channels count as music whatever the title says.
export const SHOWS = [
  { name: "Apple Music", channel: "UCBv7HEHuVlNAELGi5XJd85Q", count: 2, artistsOnly: true },
  { name: "Spotify", channel: "UCRMqQWxCWE0VMvtUElm-rEA", count: 1, artistsOnly: true },
  { name: "NPR Music", channel: "UC4eYXhJI4-7wSWc8UNRwD4A", count: 2, artistsOnly: true },
  { name: "COLORS", channel: "UC2Qw1dzXDBAZPwS7zm37g8g", count: 2, allMusic: true },
  { name: "Complex", channel: "UCE_--R1P5-kfBzHTca0dsnw", count: 1, artistsOnly: true },
  { name: "Billboard", channel: "UCsVcseUYbYjldc-XgcsiEbg", count: 1, artistsOnly: true },
  { name: "Genius", channel: "UCyFZMEnm1il5Wv3a6tPscbA", count: 1, artistsOnly: true },
  { name: "GRAMMYs", channel: "UCq4isO8ZYOZfmvGJ-_1UdIA", count: 1, artistsOnly: true },
];

// Countries whose Apple Music video charts decide which new music videos are big worldwide.
export const CHART_COUNTRIES = ["us", "gb", "ca", "au", "de", "fr"];

// Podcasts under "Listen", by the number in their Apple Podcasts link. Newest episode each.
export const PODCASTS = [
  120315823, // Popcast (The New York Times)
  788236947, // Song Exploder
  1485250501, // The Questlove Show
  1143845868, // Dissect
  1096830182, // Drink Champs
  1812462068, // Joe and Jada
  1535809341, // The Joe Budden Podcast
  1572182022, // New Rory & MAL
  1232428553, // The Breakfast Club
  1311004083, // Broken Record with Rick Rubin
  934552872, // Switched on Pop
];

// More artists, for the `artistsOnly` channels.
export const VIDEO_ARTISTS = [
  // Hip hop
  "2 Chainz", "The Alchemist", "Larry June", "Fat Joe", "Mike D", "Vic Mensa", "Ovrkast", "Molly Santana", "Cruel Santino", 
  "Freddie Gibbs", "Vince Staples", "Earl Sweatshirt", "Boldy James", "Westside Gunn", "Conway the Machine", "Benny the Butcher", "Griselda",
  "JID", "EarthGang", "Joey Badass", "Joey Bada$$", "Mac Miller", "Action Bronson", "Danny Brown", "JPEGMAFIA", "billy woods", "Mick Jenkins",
  "Noname", "Smino", "Isaiah Rashad", "ScHoolboy Q", "Ab-Soul", "Jay Rock", "Rapsody", "Little Simz", "Stormzy", "Skepta",
  "Black Thought", "The Roots", "De La Soul", "A Tribe Called Quest", "Q-Tip", "Busta Rhymes", "Missy Elliott", "Ludacris", "T.I.", "Bun B",
  "Scarface", "Juvenile", "Big Boi", "Killer Mike", "Run the Jewels", "Wu-Tang Clan", "Raekwon", "Ghostface Killah", "Method Man", "Redman",
  "Cypress Hill", "E-40", "Too $hort", "Lupe Fiasco", "Kid Cudi", "Cordae", "Jack Harlow", "BigXthaPlug", "Rod Wave", "Moneybagg Yo",
  "Flo Milli", "Rico Nasty", "Tierra Whack", "Monaleo", "Doja", "Baby Rose", "Navy Blue", "Mavi", "redveil", "Paris Texas",
  // R&B and soul
  "SZA", "Erykah Badu", "Tamia", "Dinner Party", "Jordan Ward", "Arin Ray", "Mahalia", "Sasha Keable", "BOY SODA", "Paul Stephan", "Gabriel Jacoby",
  "The Weeknd", "Frank Ocean", "Usher", "Chris Brown", "Summer Walker", "Kehlani", "Jhené Aiko", "H.E.R.", "Victoria Monét", "Coco Jones", "Muni Long",
  "Ari Lennox", "Snoh Aalegra", "Giveon", "Brent Faiyaz", "Daniel Caesar", "Steve Lacy", "Leon Thomas", "Lucky Daye", "Bryson Tiller", "PARTYNEXTDOOR",
  "Anderson .Paak", "Teyana Taylor", "Ella Mai", "Jorja Smith", "Cleo Sol", "Sault", "Ravyn Lenae", "Alex Isley", "Durand Bernarr", "Mariah the Scientist",
  "Kali Uchis", "Thundercat", "Robert Glasper", "Alicia Keys", "Mary J. Blige", "Jill Scott", "Maxwell", "D'Angelo", "Ne-Yo", "Raphael Saadiq",
  // Everyone else the world is listening to
  "Taylor Swift", "Beyoncé", "Rihanna", "Bruno Mars", "Billie Eilish", "Olivia Rodrigo", "Olivia Dean", "Sabrina Carpenter", "Ariana Grande", "Lady Gaga",
  "Adele", "Ed Sheeran", "Justin Bieber", "Harry Styles", "Dua Lipa", "Charli xcx", "Chappell Roan", "Tate McRae", "Miley Cyrus", "Lorde", "Lana Del Rey",
  "Bad Bunny", "Shakira", "Karol G", "Rosalía", "Peso Pluma", "Rauw Alejandro", "J Balvin", "Daddy Yankee", "Burna Boy", "Tems", "Tyla", "Wizkid", "Rema",
  "Ayra Starr", "Asake", "ROSÉ", "LISA", "JENNIE", "BLACKPINK", "BTS", "KATSEYE", "Coldplay", "Post Malone", "Raye", "Lola Young", "Sam Smith", "Madonna",
  "Mariah Carey", "Lauryn Hill", "Michael Jackson", "Prince", "Whitney Houston", "Stevie Wonder", "Elton John", "Gorillaz", "Tame Impala", "Kylie Minogue",
];

// The most stories to show about one artist at a time.
export const PER_ARTIST = 2;
