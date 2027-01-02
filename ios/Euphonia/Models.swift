import Foundation

// What the app shows. The site's answers are loose, so everything that may be missing is optional.
struct Song: Identifiable, Hashable {
    var id: String
    var name: String
    var artist: String
    var artistID: String?
    var albumID: String?
    var image: URL?
    var streams: Int?
    var preview: URL?
    var apple: URL?
    var ms: Int? // How long it lasts, for an album's songs
    var albumName: String? // For songs from Apple Music, which come without a Spotify album
    var day: Int? // Its US streams in the latest day, for the top songs

    var spotify: URL? { id.count == 22 ? URL(string: "https://open.spotify.com/track/\(id)") : nil }
}

struct Album: Identifiable, Hashable {
    var id: String
    var name: String
    var artist: String
    var artistID: String?
    var image: URL?
    var type: String?
    var date: Date?
    var precision: String?
    var year: Int?
    var streams: Int?
    var song: Song? // What plays from it on Discover
    var apple: URL? // For releases found on Apple Music, whose IDs start with "apple-"

    var link: URL { apple ?? Site.address("/album?id=\(id)") }
    var spotify: URL { URL(string: "https://open.spotify.com/album/\(id)")! }

    // The full date, or only as much as Spotify knows. With just a year it says January 1.
    var released: String? {
        guard let date else { return year.map(String.init) }
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = .gmt
        let parts = utc.dateComponents([.year, .month, .day], from: date)
        let isPlaceholder = parts.month == 1 && parts.day == 1 && precision != "DAY"
        if precision == "YEAR" || (isPlaceholder && precision != "MONTH") { return parts.year.map(String.init) }
        var style = Date.FormatStyle(timeZone: .gmt).year().month(.wide)
        if precision != "MONTH" { style = style.day() }
        return date.formatted(style)
    }
}

struct ArtistRef: Hashable {
    var id: String
    var name: String?
}

struct Artist {
    struct City: Identifiable {
        var name: String
        var listeners: Int
        var id: String { name }
    }
    var ref: ArtistRef
    var name: String
    var image: URL?
    var listeners: Int?
    var followers: Int?
    var rank: Int? // In the world, by listeners
    var songs: [Song] = []
    var albums: [Album] = []
    var albumCount = 0
    var latest: Album?
    var cities: [City] = []
    var photos: [URL] = [] // The wide one first
    var isPartial = false // Made from the charts and Apple Music, when the site can't look them up
}

struct Charts {
    var updated: Date?
    var trending: [Album]
    var newReleases: [Album]
    var topAlbums: [Album]
    var streamedAlbums: [Album]
    var trendingSongs: [Song]
    var topSongs: [Song]
    var mix: [Song]
    var albumMoves: [String: Move]
    var songMoves: [String: Move]
    var bigWeeks: [BigWeek] // The biggest first
    var tours: [Show]
    var known: [Artist.Face] // Everyone the site has a photo of, the biggest first

    func shows(of artist: String) -> [Show] { tours.filter { $0.artistID == artist } }
    // One show for each artist, near DC first.
    var nextShows: [Show] {
        var seen = Set<String>()
        return tours.sorted { ($0.isNear ? 0 : 1, $0.at) < ($1.isNear ? 0 : 1, $1.at) }.filter { seen.insert($0.artist).inserted }
    }

    var songs: [Song] { trendingSongs + topSongs + mix }
    // Each song once, in the site's order, as the daily game counts on it (songPool.js). The last copy is the one that counts.
    private static func once(_ songs: [Song]) -> [Song] {
        var places: [String: Int] = [:], found: [Song] = []
        for song in songs { if let place = places[song.id] { found[place] = song } else { places[song.id] = found.count; found.append(song) } }
        return found
    }
    var pool: [Song] { Self.once(mix + topSongs + trendingSongs + trending.compactMap(\.song)).filter { $0.preview != nil } }
    var everySong: [Song] { Self.once(mix + topSongs + trending.compactMap(\.song) + trendingSongs) }
    var albums: [Album] { trending + newReleases + topAlbums + streamedAlbums }
}

// How a place on a chart changed since the day before.
enum Move: Hashable {
    case up(Int), down(Int), new

    static func all(_ ids: [String], before: [String]) -> [String: Move] {
        guard !before.isEmpty else { return [:] }
        var moves: [String: Move] = [:]
        for (place, id) in ids.enumerated() {
            guard let last = before.firstIndex(of: id) else { moves[id] = .new; continue }
            if last != place { moves[id] = last > place ? .up(last - place) : .down(place - last) }
        }
        return moves
    }
}

extension Int {
    var full: String { formatted(.number.locale(Locale(identifier: "en_US"))) }
    var short: String { formatted(.number.notation(.compactName).precision(.significantDigits(1...3)).locale(Locale(identifier: "en_US"))) }
}
