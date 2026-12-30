// Controls what the news page shows. Edit these lists to change it.

// Stories are searched for by genre…
export const GENRES = ["hip hop", "hip-hop", "rapper", "rappers", "rap album", "rap song", "rap music", "mixtape"];

// …and by artist. Naming one of these in the headline moves a story up.
export const ARTISTS = [
  "Drake", "Kendrick Lamar", "Travis Scott", "Kanye West", "J. Cole", "Tyler, the Creator", "Playboi Carti", "Metro Boomin", "21 Savage",
  "Lil Baby", "Lil Wayne", "Lil Uzi Vert", "Lil Durk", "Gunna", "Young Thug", "Don Toliver", "A$AP Rocky", "Nicki Minaj", "Cardi B",
  "Megan Thee Stallion", "Doechii", "Doja Cat", "GloRilla", "Latto", "Ice Spice", "Eminem", "Jay-Z", "Nas", "Snoop Dogg", "Dr. Dre", "50 Cent",
  "Pusha T", "Clipse", "Meek Mill", "Frank Ocean", "Baby Keem", "NBA YoungBoy", "Central Cee", "Yeat", "Jeezy", "Rick Ross", "Tupac",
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
  // Gossip and court news, which make the page feel like a tabloid
  "husband", "wife", "ex-wife", "ex-husband", "lawyer", "lawyers", "attorney", "arrest", "arrested", "mugshot", "bodycam", "body cam", "lawsuit", "sues", "sued", "suing",
  "court", "courtroom", "judge", "prison", "jail", "custody", "indicted", "bail", "pretrial", "prosecutor", "prosecutors", "accuser", "polygraph", "cuts ties", "slams", "claps back",
];

// The only sites stories come from. The ones with `feeds` offer them for free, without limits.
// The others come through Currents, at a request each per refresh.
// `hipHop` feeds are only about this music, so their stories need less checking.
export const SITES = {
  "rollingstone.com": {
    name: "Rolling Stone",
    feeds: ["https://www.rollingstone.com/music/music-news/feed/", "https://www.rollingstone.com/music/music-news/feed/?paged=2"],
  },
  "billboard.com": {
    name: "Billboard",
    hipHop: true,
    feeds: ["https://www.billboard.com/c/music/rb-hip-hop/feed/", "https://www.billboard.com/c/music/rb-hip-hop/feed/?paged=2"],
  },
  "pitchfork.com": { name: "Pitchfork", feeds: ["https://pitchfork.com/feed/feed-news/rss"] },
  "xxlmag.com": { name: "XXL", hipHop: true, feeds: ["https://www.xxlmag.com/feed/"] },
  "hypebeast.com": { name: "Hypebeast", feeds: ["https://hypebeast.com/music/feed"] },
  "variety.com": { name: "Variety", feeds: ["https://variety.com/v/music/feed/"] },
  "theguardian.com": { name: "The Guardian", hipHop: true, feeds: ["https://www.theguardian.com/music/hip-hop/rss"] },
  "bbc.co.uk": { name: "BBC", feeds: ["https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml"] },
  "nytimes.com": { name: "The New York Times", feeds: ["https://rss.nytimes.com/services/xml/rss/nyt/Music.xml"] },
  "newsroom.spotify.com": { name: "Spotify", feeds: ["https://newsroom.spotify.com/feed/", "https://newsroom.spotify.com/feed/?paged=2"] },
  "complex.com": { name: "Complex" },
  "forbes.com": { name: "Forbes" },
  "apnews.com": { name: "AP News" },
};

// Spotify also writes about its app, audiobooks and business. Only headlines with one of the
// first words and none of the second are shown, whatever the genre, and only the newest few.
export const SPOTIFY = {
  count: 2,
  days: 21,
  words: ["Billions Club", "Wrapped", "album", "albums", "artist", "artists", "song", "songs", "music", "concert", "tour", "rap", "hip-hop", "RapCaviar", "On Stage"],
  not: ["audiobook", "audiobooks", "podcast", "podcasts", "device", "devices", "premium", "subscribers", "earnings", "investors", "app", "feature", "features"],
};

// Their photos are small, or collages with stickers and circles on them. These stories show a portrait of the artist.
export const PORTRAIT_SITES = ["theguardian.com", "xxlmag.com"];

// Tragedies stay in the headlines, without their photo, which can be hard to look at.
export const SERIOUS_WORDS = [
  "killed", "kills", "dead", "dies", "death", "deaths", "deadly", "murder", "murdered", "shot", "shooting", "stabbed", "stabbing", "stampede",
  "crash", "suicide", "overdose", "assault", "assaulted", "rape", "abuse", "trafficking",
];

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

// The music videos on Discover: the countries whose Apple Music charts they come from, English
// ones first, and the filters. Charts name genres in their own language. A video joins the first match.
export const MUSIC_VIDEO_COUNTRIES = ["us", "gb", "ca", "au", "ng", "za", "de", "fr", "nl", "mx", "es", "br", "kr", "jp"];
export const MUSIC_VIDEO_GENRES = [
  { name: "K-pop", match: /k-pop|한국/i },
  { name: "Latin", match: /latin|español|mexicana|urbano|salsa|sertanejo|brasileira|baile funk|mpb|pagode/i },
  { name: "Afrobeats", match: /afro|african|amapiano|dancehall/i },
  { name: "Hip-hop", match: /hip.?hop|\brap\b|힙합/i },
  { name: "R&B", match: /r&b|\bsoul\b/i },
  { name: "Pop", match: /^(indie )?pop$|^pop \/|^dance$|^(팝|댄스)$/i },
];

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

// YouTube's own music playlists behind the trending videos on Discover. YouTube keeps them up to date.
export const TRENDING_LISTS = [
  "PL4fGSI1pDJn69On1f-8NAvX_CYlx7QyZc", // Top 100 Music Videos United States
  "PL4fGSI1pDJn6O1LS0XSdF3RyO0Rq_LDeI", // Top 100 Songs United States
  "RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs", // The Hit List
  "RDCLAK5uy_lBGRuQnsG37Akr1CY4SxL0VWFbPrbO4gs", // On Everything: Today's Hip-Hop Hits
];
