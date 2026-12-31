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

// Names the play counts list differently.
export const OTHER_NAMES = { "Kanye West": "Ye", Tupac: "2Pac", "NBA YoungBoy": "YoungBoy Never Broke Again" };

// How the top stories are sorted. Who a story is about counts slightly more than how new it is.
export const RANKING = { artist: 0.55, fresh: 0.45 };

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
export const SHOWS = [
  { name: "Apple Music", channel: "UCBv7HEHuVlNAELGi5XJd85Q", count: 2, artistsOnly: true },
  { name: "Spotify", channel: "UCRMqQWxCWE0VMvtUElm-rEA", count: 1, artistsOnly: true },
  { name: "NPR Music", channel: "UC4eYXhJI4-7wSWc8UNRwD4A", count: 2, artistsOnly: true },
  { name: "Amazon Music", channel: "UCPqftlDSXpl3V4u044KT88w", count: 1, artistsOnly: true },
  { name: "Hot Ones", channel: "UCPD_bxCRGpmmeQcbe2kpPaA", count: 1, artistsOnly: true },
  { name: "COLORS", channel: "UC2Qw1dzXDBAZPwS7zm37g8g", count: 2 },
  { name: "Complex", channel: "UCE_--R1P5-kfBzHTca0dsnw", count: 1, artistsOnly: true },
  { name: "Billboard", channel: "UCsVcseUYbYjldc-XgcsiEbg", count: 1, artistsOnly: true },
  { name: "Genius", channel: "UCyFZMEnm1il5Wv3a6tPscbA", count: 1, artistsOnly: true },
  { name: "GRAMMYs", channel: "UCq4isO8ZYOZfmvGJ-_1UdIA", count: 1, artistsOnly: true },
];

// Artists' own channels, where their new music videos come out first. Each shows its newest one.
export const ARTIST_CHANNELS = [
  { name: "Drake", channel: "UCByOQJjav0CUDwxCk-jVNRQ" },
  { name: "Kendrick Lamar", channel: "UC3lBXcrKFnFAFkfVk5WuKcQ" },
  { name: "Travis Scott", channel: "UCtxdfwb9wfkoGocVUAJ-Bmg" },
  { name: "SZA", channel: "UCO5IQ70V7l-XpHW40HwaGsw" },
  { name: "Doja Cat", channel: "UCzpl23pGTHVYqvKsgY0A-_w" },
  { name: "Tyler, the Creator", channel: "UCsQBsZJltmLzlsJNG7HevBg" },
  { name: "Playboi Carti", channel: "UC652oRUvX1onwrrZ8ADJRPw" },
  { name: "Frank Ocean", channel: "UCqf-kTp9ERV5T1rPayno7LA" },
  { name: "Eminem", channel: "UC20vb-R_px4CguHzzBPhoyQ" },
  { name: "J. Cole", channel: "UCnc6db-y3IU7CkT_yeVXdVg" },
  { name: "Don Toliver", channel: "UCgT01FILdWB9BsXBXKjpQ7A" },
  { name: "A$AP Rocky", channel: "UC0KAFLxIiaR_FFNYDL3utGw" },
  { name: "Lil Uzi Vert", channel: "UCqwxMqUcL-XC3D9-fTP93Mg" },
  { name: "Lil Wayne", channel: "UCEOhcOACopL42xyOBIv1ekg" },
  { name: "Lil Baby", channel: "UCVS88tG_NYgxF6Udnx2815Q" },
  { name: "Metro Boomin", channel: "UCKC11MOR51CLg4JpYj8jb4g" },
  { name: "21 Savage", channel: "UCOjEHmBKwdS7joWpW0VrXkg" },
  { name: "Gunna", channel: "UCAkIMkEaa9sZmjcy7mfd5lQ" },
  { name: "Young Thug", channel: "UCuwdplPbuTFZj_64d03tSBA" },
  { name: "Nicki Minaj", channel: "UC3jOd7GUMhpgJRBhiLzuLsg" },
  { name: "Cardi B", channel: "UCxMAbVFmxKUVGAll0WVGpFw" },
  { name: "Megan Thee Stallion", channel: "UCKrdjiuS66yXOdEZ_cOD_TA" },
  { name: "Doechii", channel: "UCksiqtuWYtN2YluvAQnV2dQ" },
  { name: "Latto", channel: "UCRQ6wJbGwbF9Wmvp5HfT7Pg" },
  { name: "Kanye West", channel: "UCs6eXM7s8Vl5WcECcRHc2qQ" },
  { name: "Jeezy", channel: "UCOtQCJMkhhR5p71J4fkyRQg" },
  { name: "2 Chainz", channel: "UCcZzRX_ZDV-Sg04Ir-upxPA" },
  { name: "BigXthaPlug", channel: "UCEJdOGwm6CNtc_kIa_Qjy6A" },
  { name: "Rod Wave", channel: "UCenjunBhBhvKjfDAESnoppw" },
  { name: "The Weeknd", channel: "UC0WP5P-ufpRfjbNrmOWwLBQ" },
  { name: "Beyoncé", channel: "UCuHzBCaKmtaLcRAOoazhCPA" },
  { name: "Rihanna", channel: "UCcgqSM4YEo5vVQpqwN-MaNw" },
  { name: "Bruno Mars", channel: "UCoUM-UJ7rirJYP8CQ0EIaHA" },
  { name: "Billie Eilish", channel: "UCiGm_E4ZwYSHV3bcW1pnSeQ" },
  { name: "Summer Walker", channel: "UCSpNS4dJ8wIScwMqatIdiQw" },
  { name: "Kehlani", channel: "UCuE1A4MDBt8YkgUkRAKMtjw" },
  { name: "Jhené Aiko", channel: "UCcHl3bzvpMh74okqhV5UPOw" },
  { name: "Brent Faiyaz", channel: "UCtdVC7nSYNOpKroA5JicNig" },
  { name: "Daniel Caesar", channel: "UCKJg5mkBn18dtRFWUy_v1mw" },
  { name: "Steve Lacy", channel: "UCRt1A0W4iZfvsOhAH1yft2Q" },
  { name: "Kali Uchis", channel: "UCQTuAezPu6MOpcIJ1Tz9dNA" },
  { name: "Tems", channel: "UCWfi5ELXGAe-DCA6cOP3aNw" },
  { name: "Wizkid", channel: "UCE0-Bxu88d4bsGCv34zvtbA" },
  { name: "Rema", channel: "UCHGF6zfD2gwLuke95X3CKFQ" },
  { name: "Bad Bunny", channel: "UCmBA_wu8xGg1OfOkfW13Q0Q" },
  { name: "Post Malone", channel: "UCeLHszkByNZtPKcaVXOCOQQ" },
  { name: "Taylor Swift", channel: "UCqECaJ8Gagnn7YCbPEzWH6g" },
  { name: "Ariana Grande", channel: "UC9CoOnJkIBMdeijd9qYoT_g" },
  { name: "Sabrina Carpenter", channel: "UCPKWE1H6xhxwPlqUlKgHb_w" },
  { name: "Olivia Dean", channel: "UCT3cEUoL1X0_BxN6q7LVH1w" },
];

// How videos are sorted: who they're about, how much they're being watched, and how new they are.
export const VIDEO_RANKING = { artist: 0.3, watched: 0.2, fresh: 0.5 };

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

// Where those have full episodes on video: their own YouTube channel, or their show on Spotify when it has
// video there. The others only make audio, or only put clips on YouTube.
export const PODCAST_VIDEOS = {
  120315823: { youtube: "UCuvi5FAcFurbj0U_7rP95MA" }, // Popcast
  1485250501: { youtube: "UCvSjMQpSM8QvvYj8rCe_l7A" }, // The Questlove Show
  1143845868: { spotify: "2b025hq3gJ17tQdxS3aV43" }, // Dissect
  1096830182: { youtube: "UCUseCJIxUbK_WIn0sUvBZVg" }, // Drink Champs
  1535809341: { youtube: "UC23_r1bpkTWaBltbXsQxysA" }, // The Joe Budden Podcast
  1232428553: { youtube: "UChi08h4577eFsNXGd3sxYhw" }, // The Breakfast Club
  1311004083: { youtube: "UCZ8_-dTIxnLOLt3jfH5XHJw" }, // Broken Record
};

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
