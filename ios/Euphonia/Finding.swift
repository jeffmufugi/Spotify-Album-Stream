import Foundation

// Search, and what's new from the artists the listener follows.
extension Site {
    struct Found {
        var best: SearchKind?
        var artists: [Artist.Face]
        var albums: [Album]
        var songs: [Song]
    }
    enum SearchKind: String, CaseIterable { case artists, albums, songs }

    static func search(_ query: String) async throws -> Found {
        var parts = URLComponents(url: address("/api/search"), resolvingAgainstBaseURL: false)!
        parts.queryItems = [URLQueryItem(name: "q", value: query)]
        parts.percentEncodedQuery = parts.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        let json = try await fetch(parts.url!)
        let kind = json.topResults.items.first.data.uri.text?.split(separator: ":").dropFirst().first
        return Found(
            best: kind.flatMap { ["artist": .artists, "album": .albums, "track": .songs][String($0)] },
            artists: json.artists.items.list.compactMap { item in
                guard let id = item.data.uri.uriID, let name = item.data.profile.name.text else { return nil }
                return Artist.Face(id: id, name: name, image: item.data.visuals.avatarImage.sources.first.url.asURL)
            },
            albums: json.albums.items.list.compactMap { item in
                guard let id = item.data.uri.uriID, let name = item.data.name.text else { return nil }
                let artist = item.data.artists.items.first
                return Album(id: id, name: name, artist: artist.profile.name.text ?? "", artistID: artist.uri.uriID, image: item.data.coverArt.sources.first.url.asURL, year: item.data.date.year.number)
            },
            songs: json.tracks.items.list.compactMap { item in
                let track = item.data
                guard let id = track.id.text ?? track.uri.uriID, let name = track.name.text else { return nil }
                let artist = track.artists.items.first
                return Song(id: id, name: name, artist: artist.profile.name.text ?? "", artistID: artist.uri.uriID, albumID: track.albumOfTrack.id.text, image: track.albumOfTrack.coverArt.sources.first.url.asURL)
            }
        )
    }

    // Artists with photos, and who's close to whom.
    static let similarArtists = URL(string: "https://raw.githubusercontent.com/jeffmufugi/Spotify-Album-Stream/main/totalstreams/src/similar.json")!

    // More artists with photos, for picking some to follow.
    static func fetchFaces() async throws -> [Artist.Face] {
        let json = try await fetch(similarArtists)
        return (json.artists.value as? [String: [String]] ?? [:]).compactMap { id, artist in
            artist.count > 1 ? Artist.Face(id: id, name: artist[0], image: URL(string: "https://i.scdn.co/image/\(artist[1])")) : nil
        }.sorted { $0.name < $1.name }
    }

    struct Video: Identifiable, Hashable {
        var id: String
        var title: String
        var artist: String
        var date: Date
        var image: URL { URL(string: "https://i.ytimg.com/vi/\(id)/hq720.jpg")! }
        var url: URL { URL(string: "https://www.youtube.com/watch?v=\(id)")! }
    }

    // The most watched music videos right now, on YouTube.
    static func fetchTrendingVideos() async throws -> [(clip: Clip, name: String, artist: String)] {
        try await fetch(address("/api/trendingvideos")).videos.list.compactMap { json in
            guard let id = json.id.text, let title = json.title.text, let name = json.name.text else { return nil }
            let short = name.replacing(#/\s*[(\[](ft|feat|with|from)\b.*$/#.ignoresCase(), with: "")
            return (Clip(id: id, isPodcast: false, url: URL(string: "https://www.youtube.com/watch?v=\(id)")!, title: title, show: "YouTube", published: json.published.asDate ?? .now,
                         views: json.views.number, image: YouTube.still(id)), short, json.artist.text ?? "")
        }
    }

    struct MusicVideo: Identifiable { var id: String; var name: String; var artist: String; var image: URL?; var url: URL }
    // By genre, from Apple Music.
    static func fetchMusicVideos() async throws -> [(name: String, videos: [MusicVideo])] {
        try await fetch(address("/api/musicvideos")).genres.list.compactMap { genre in
            guard let name = genre.name.text else { return nil }
            return (name, genre.videos.list.compactMap { json in
                guard let id = json.id.text, let url = json.url.asURL else { return nil }
                return MusicVideo(id: id, name: json.name.text ?? "", artist: json.artist.text ?? "", image: json.image.asURL, url: url)
            })
        }
    }

    // The last four months' videos, a few of each artist's.
    static func fetchVideos(_ artists: [Artist.Face]) async -> [Video] {
        await withTaskGroup(of: [Video].self) { group in
            for artist in artists.prefix(6) {
                group.addTask {
                    let latest = (try? await fetch(address("/api/artistvideos?id=\(artist.id)")))?.latest.list ?? []
                    return Array(latest.compactMap { json -> Video? in
                        guard let id = json.id.text, let title = json.title.text, let date = json.published.asDate, Date.now.timeIntervalSince(date) < 120 * 86400,
                              !title.localizedCaseInsensitiveContains("audio"), !title.localizedCaseInsensitiveContains("lyric"), !title.localizedCaseInsensitiveContains("visualizer") else { return nil }
                        return Video(id: id, title: title, artist: artist.name, date: date)
                    }.prefix(4))
                }
            }
            return await group.reduce(into: []) { $0 += $1 }.sorted { $0.date > $1.date }
        }
    }
}

extension AppleMusic {
    // Apple's own IDs for artists, which don't change.
    @MainActor private static var ids: [String: Int] = [:]

    @MainActor private static func known(_ artists: [Artist.Face]) async -> [(id: Int, artist: Artist.Face)] {
        await withTaskGroup(of: (Int, Artist.Face)?.self) { group in
            for artist in artists.prefix(12) {
                if let id = ids[artist.id] { group.addTask { (id, artist) } } else { group.addTask { (try? await findArtist(artist.name)).flatMap { $0 }.map { ($0, artist) } } }
            }
            var found: [(id: Int, artist: Artist.Face)] = []
            for await one in group { if let one { found.append((one.0, one.1)); ids[one.1.id] = one.0 } }
            return found
        }
    }

    // The artists' releases from the last nine months, the newest first.
    @MainActor static func newReleases(by artists: [Artist.Face], charts: Charts?) async throws -> [Album] {
        let known = await known(artists)
        guard !known.isEmpty else { return [] }
        let results = try await lookUp(known.map(\.id), "album", most: 50, sort: "recent")
        var seen = Set<String>(), counts: [String: Int] = [:]
        let most = min(4, max(2, 12 / known.count + 1))
        return results.compactMap { json -> Album? in
            guard json.wrapperType.text == "collection", let id = json.collectionId.number, let full = json.collectionName.text, let date = json.releaseDate.asDate,
                  Date.now.timeIntervalSince(date) < 270 * 86400,
                  let by = known.first(where: { $0.id == json.artistId.number || plain(json.artistName.text ?? "").contains(plain($0.artist.name)) })?.artist else { return nil }
            let type = full.hasSuffix(" - Single") ? "Single" : full.hasSuffix(" - EP") ? "EP" : "Album"
            let name = full.replacingOccurrences(of: " - \(type)", with: "")
            guard seen.insert(plain(name)).inserted else { return nil } // The clean version, or a song by two of them
            // Its own page here, for releases on Discover too
            if let own = charts?.albums.first(where: { base($0.name) == base(name) && $0.artistID == by.id }) { return own.date == nil ? { var own = own; own.date = date; return own }() : own }
            return Album(id: "apple-\(id)", name: name, artist: by.name, artistID: by.id, image: json.artworkUrl100.text.flatMap { URL(string: $0.replacingOccurrences(of: "100x100bb", with: "640x640bb")) },
                         type: type, date: date, precision: "DAY", year: Calendar.current.component(.year, from: date), apple: json.collectionViewUrl.asURL)
        }
        .sorted { ($0.date ?? .distantPast) > ($1.date ?? .distantPast) }
        .filter { counts[$0.artistID ?? "", default: 0] += 1; return counts[$0.artistID ?? ""]! <= most }
    }

    // Songs by the artists, in a random order or the biggest first.
    @MainActor static func songs(by artists: [Artist.Face], isShuffled: Bool = true) async throws -> [Song] {
        let known = await known(artists)
        guard !known.isEmpty else { return [] }
        var seen = Set<String>()
        let songs = try await lookUp(known.map(\.id), "song", most: 60, sort: nil).compactMap { json -> Song? in
            guard json.kind.text == "song", json.previewUrl.exists, json.trackExplicitness.text != "cleaned", let id = json.trackId.number, let name = json.trackName.text,
                  let by = known.first(where: { $0.id == json.artistId.number })?.artist, seen.insert(base(name) + by.id).inserted else { return nil }
            return Song(id: "apple-\(id)", name: name, artist: by.name, artistID: by.id, image: json.artworkUrl100.text.flatMap { URL(string: $0.replacingOccurrences(of: "100x100bb", with: "300x300bb")) },
                        preview: json.previewUrl.asURL, apple: json.trackViewUrl.asURL, albumName: json.collectionName.text)
        }
        return isShuffled ? songs.shuffled() : songs
    }
}
