import Foundation

// The site's own addresses: its answers, and the charts it saves every day. No keys, as those stay on its server.
enum Site {
    // To try a version that isn't live, add SITE to the scheme's environment variables, such as http://localhost:5199
    static let home = ProcessInfo.processInfo.environment["SITE"].flatMap { URL(string: $0) } ?? URL(string: "https://euphoniamusic.com")!
    private static let savedCharts = URL(string: "https://raw.githubusercontent.com/jeffmufugi/Spotify-Album-Stream/main/totalstreams/src/charts.json")!

    static func address(_ path: String) -> URL { URL(string: path, relativeTo: home)!.absoluteURL }

    struct Failed: Error {}

    static func fetch(_ url: URL) async throws -> JSON {
        let (data, response) = try await URLSession.shared.data(for: URLRequest(url: url, timeoutInterval: 15))
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw Failed() }
        return try JSON(data: data)
    }

    // MARK: Charts

    private static var chartsFile: URL { URL.cachesDirectory.appending(path: "charts.json") }

    // The last charts this phone saw, to show right away.
    static func keptCharts() -> Charts? {
        (try? Data(contentsOf: chartsFile)).flatMap { try? JSON(data: $0) }.flatMap(charts)
    }

    static func fetchCharts() async throws -> Charts {
        for url in [address("/charts.json"), savedCharts] {
            var request = URLRequest(url: url, timeoutInterval: 15)
            request.cachePolicy = .reloadRevalidatingCacheData
            guard let (data, _) = try? await URLSession.shared.data(for: request), let json = try? JSON(data: data), let found = charts(json) else { continue }
            try? data.write(to: chartsFile)
            return found
        }
        throw Failed()
    }

    static func charts(_ json: JSON) -> Charts? {
        func albums(_ key: String) -> [Album] { json[key].list.compactMap(album) }
        func songs(_ key: String) -> [Song] { json[key].list.compactMap(song) }
        let trending = albums("trending"), trendingSongs = songs("trendingSongs")
        guard !trending.isEmpty else { return nil }
        let before = json.before
        return Charts(
            updated: json.updated.asDate, trending: trending, newReleases: albums("newReleases"), topAlbums: albums("topAlbums"),
            streamedAlbums: albums("streamedAlbums"), trendingSongs: trendingSongs, topSongs: songs("topSongs"), mix: songs("mix"),
            albumMoves: Move.all(trending.map(\.id), before: before.albums.list.compactMap(\.text)),
            songMoves: Move.all(trendingSongs.map(\.id), before: before.songs.list.compactMap(\.text)),
            bigWeeks: bigWeeks(json), tours: shows(json.dcShows.list + json.tours.list), known: faces(json.tours.list + json.dcShows.list, songs: songs("topSongs") + trendingSongs + songs("mix"))
        )
    }

    // The venues near DC list their own. A day that's on both lists counts once.
    private static func shows(_ tours: [JSON]) -> [Show] {
        var seen = Set<String>()
        return tours.flatMap { tour in
            tour.dates.list.compactMap { json -> Show? in
                guard var show = Show(json), show.isUpcoming, let artist = tour.artist.text, seen.insert("\(artist)\(show.at.prefix(10))").inserted else { return nil }
                show.artist = artist
                show.artistID = tour.artistId.text
                show.image = tour.image.asURL
                if let lat = json.lat.value as? Double, let lon = json.lon.value as? Double { show.isNear = abs(lat - 38.91) < 1 && abs(lon + 77.04) < 1.27 } // About 110 km
                return show
            }
        }.sorted { $0.at < $1.at }
    }

    private static func faces(_ tours: [JSON], songs: [Song]) -> [Artist.Face] {
        var fame: [String: Int] = [:]
        for song in songs { if let id = song.artistID { fame[id] = max(fame[id] ?? 0, song.streams ?? 1) } }
        var seen = Set<String>()
        return tours.compactMap { tour -> (Artist.Face, Int)? in
            guard let id = tour.artistId.text, let name = tour.artist.text, let image = tour.image.asURL, seen.insert(id).inserted else { return nil }
            return (Artist.Face(id: id, name: name, image: image), (fame[id] ?? 0) * 1000 + (tour.total.number ?? 0))
        }.sorted { $0.1 > $1.1 }.map(\.0)
    }

    // How many streams each album and artist got in the past day.
    static func fetchDaily() async throws -> [String: Int] {
        let items = try await fetch(address("/api/daily")).items.value as? [String: Any] ?? [:]
        return items.compactMapValues { value in
            let json = JSON(value)
            guard let day = json.updated.text.flatMap({ try? Date("\($0)T00:00:00Z", strategy: .iso8601) }), Date.now.timeIntervalSince(day) < 3 * 86400 else { return nil }
            return json.streams.number
        }
    }

    private static func song(_ json: JSON) -> Song? {
        guard let id = json.id.text, let name = json.name.text else { return nil }
        return Song(id: id, name: name, artist: json.artist.text ?? "", artistID: json.artistId.text, albumID: json.albumId.text, image: json.image.asURL,
                    streams: json.streams.number, preview: json.apple.preview.asURL, apple: json.apple.url.asURL, day: json.day.number)
    }

    private static func album(_ json: JSON) -> Album? {
        guard let id = json.albumId.text, let name = json.name.text else { return nil }
        return Album(id: id, name: name, artist: json.artist.text ?? "", artistID: json.artistId.text, image: json.image.asURL, type: json.type.text,
                     date: json.date.asDate, year: json.year.number, streams: json.streams.number, song: song(json.song))
    }

    // MARK: The year's No. 1s, and smaller artists

    // The app comes with a copy of these, for when the site's can't be reached.
    private static func bundled(_ name: String) -> JSON {
        JSON(Bundle.main.url(forResource: name, withExtension: "json").flatMap { try? Data(contentsOf: $0) }.flatMap { try? JSON(data: $0).value })
    }

    private static func bigWeeks(_ json: JSON) -> [BigWeek] {
        let list = json.albumSales.list
        return (list.isEmpty ? bundled("biggestweeks").albumSales.list : list).compactMap { json in
            guard let album = album(json), let units = json.units.number else { return nil }
            return BigWeek(album: album, units: units, weeks: json.weeks.number ?? 1)
        }
    }

    static func fetchNewArtists() async -> NewArtists {
        let live = (try? await fetch(address("/newtoyou.json"))).flatMap { newArtists($0) }
        return live ?? newArtists(bundled("newtoyou")) ?? NewArtists(stars: [], artists: [:])
    }

    private static func newArtists(_ json: JSON) -> NewArtists? {
        let artists = (json.artists.value as? [String: Any] ?? [:]).reduce(into: [String: NewArtists.Smaller]()) { found, entry in
            let one = JSON(entry.value)
            guard let name = one.name.text, var song = song(one.song), song.preview != nil else { return }
            song.albumName = one.song.album.text
            found[entry.key] = NewArtists.Smaller(artist: Artist.Face(id: entry.key, name: name, image: one.image.asURL), song: song, year: one.song.date.text.flatMap { Int($0.prefix(4)) })
        }
        let stars = json.guides.list.compactMap { star -> NewArtists.Star? in
            guard let id = star.id.text, let name = star.name.text else { return nil }
            return NewArtists.Star(id: id, name: name, image: star.image.asURL, like: star.like.list.compactMap(\.text), near: Set(star.near.list.compactMap(\.text)))
        }
        return stars.isEmpty || artists.isEmpty ? nil : NewArtists(stars: stars, artists: artists)
    }

    // MARK: Songs from years ago

    private static func day(_ text: String) -> Date? { try? Date("\(text)T00:00:00Z", strategy: .iso8601) }

    static func fetchYears() async throws -> (years: [Int: Year], day: Date) {
        let json = try await fetch(address("/years.json"))
        let found = json.years.value as? [String: Any] ?? [:]
        guard let updated = json.updated.text.flatMap(day), !found.isEmpty else { throw Failed() }
        return (found.reduce(into: [:]) { years, entry in
            guard let key = Int(entry.key) else { return }
            let year = JSON(entry.value)
            let hits = year.songs.list.compactMap { json in
                song(json).map { song in
                    var song = song
                    song.albumName = json.album.text
                    return Year.Hit(song: song, place: json.place.number ?? 0, daily: json.daily.number ?? 0)
                }
            }
            years[key] = Year(first: (year["first"].name.text ?? "", year["first"].artist.text ?? ""), hits: hits)
        }, updated)
    }

    // MARK: Songs of the day

    struct Day {
        var date: Date?
        var songs: [(song: Song, plays: Int)]
    }

    static func fetchDays() async throws -> [String: Day] {
        let places = try await fetch(address("/api/places")).places
        return ["global", "us"].reduce(into: [:]) { days, key in
            let date = places[key].date.text.flatMap { try? Date("\($0)T00:00:00Z", strategy: .iso8601) }
            days[key] = Day(date: date, songs: places[key].songs.list.compactMap { json in song(json).map { ($0, json.day.number ?? 0) } })
        }
    }

    // MARK: Albums

    static func fetchTracks(_ album: Album) async throws -> [Song] {
        let items = try await fetch(address("/api/album?id=\(album.id)")).data.album.tracks.items.list
        let songs = items.compactMap { item -> Song? in
            let track = item.track
            guard let id = track.uri.uriID, let name = track.name.text else { return nil }
            let artist = track.artists.items.first
            return Song(id: id, name: name, artist: artist.profile.name.text ?? album.artist, artistID: artist.uri.uriID, albumID: album.id,
                        image: album.image, streams: track.playcount.number ?? 0, ms: track.duration.totalMilliseconds.number)
        }
        if songs.isEmpty { throw Failed() }
        return songs
    }

    static func fetchAlbum(_ id: String) async throws -> Album {
        let album = try await fetch(address("/api/albummeta?id=\(id)")).data.album
        guard let name = album.name.text else { throw Failed() }
        let artist = album.artists.items.first
        return Album(id: id, name: name, artist: artist.profile.name.text ?? "", artistID: artist.uri.uriID, image: album.coverArt.sources.first.url.asURL,
                     type: album.type.text, date: album.date.isoString.asDate, precision: album.date.precision.text,
                     year: album.date.isoString.text.flatMap { Int($0.prefix(4)) })
    }

    // MARK: Artists

    private static func albums(_ json: JSON, artist: String, id: String) -> [Album] {
        json.items.list.compactMap { item in
            let release = item.releases.items.first
            return self.release(release, artist: artist, artistID: id)
        }
    }

    private static func release(_ json: JSON, artist: String, artistID: String) -> Album? {
        guard let id = json.id.text, let name = json.name.text else { return nil }
        let day = json.date
        var date = day.isoString.asDate
        if date == nil, let year = day.year.number {
            var utc = Calendar(identifier: .gregorian)
            utc.timeZone = .gmt
            date = utc.date(from: DateComponents(year: year, month: day.month.number ?? 1, day: day.day.number ?? 1))
        }
        return Album(id: id, name: name, artist: artist, artistID: artistID, image: json.coverArt.sources.first.url.asURL, type: json.type.text,
                     date: date, precision: day.precision.text, year: day.year.number)
    }

    static func fetchArtist(_ ref: ArtistRef) async throws -> Artist {
        let artist = try await fetch(address("/api/artistoverview?id=\(ref.id)")).data.artist
        guard let name = artist.profile.name.text else { throw Failed() }
        let music = artist.discography
        let songs = music.topTracks.items.list.compactMap { item -> Song? in
            let track = item.track
            guard let id = track.id.text ?? track.uri.uriID, let title = track.name.text else { return nil }
            return Song(id: id, name: title, artist: name, artistID: ref.id, albumID: track.album.uri.uriID, image: track.album.coverArt.sources.first.url.asURL, streams: track.playcount.number)
        }
        return Artist(
            ref: ref, name: name, image: artist.visuals.avatarImage.sources.first.url.asURL, listeners: artist.stats.monthlyListeners.number,
            followers: artist.stats.followers.number, rank: artist.stats.worldRank.number,
            songs: songs.sorted { ($0.streams ?? 0) > ($1.streams ?? 0) }, albums: albums(music.albums, artist: name, id: ref.id),
            albumCount: music.albums.totalCount.number ?? 0, latest: release(music.latest, artist: name, artistID: ref.id),
            cities: artist.stats.topCities.items.list.prefix(5).compactMap { city in
                city.city.text.map { Artist.City(name: $0, listeners: city.numberOfListeners.number ?? 0) }
            },
            photos: [artist.visuals.headerImage.sources.first.url.asURL].compactMap { $0 } + artist.visuals.gallery.items.list.prefix(6).compactMap { $0.sources.first.url.asURL }
        )
    }

    static func fetchAllAlbums(_ artist: Artist) async throws -> [Album] {
        let json = try await fetch(address("/api/artistalbums?id=\(artist.ref.id)"))
        return albums(json.data.artist.discography.albums, artist: artist.name, id: artist.ref.id)
    }

    // What's known about an artist without looking them up.
    static func partialArtist(_ ref: ArtistRef, charts: Charts?) async throws -> Artist {
        var seen = Set<String>()
        let songs = (charts?.songs ?? []).filter { $0.artistID == ref.id && seen.insert($0.id).inserted }.sorted { ($0.streams ?? 0) > ($1.streams ?? 0) }
        var known = Set<String>()
        let albums = (charts?.albums ?? []).filter { $0.artistID == ref.id && known.insert($0.id).inserted }
        guard let name = ref.name ?? songs.first?.artist ?? albums.first?.artist else { throw Failed() }
        var artist = Artist(ref: ref, name: name, image: nil, songs: songs, albums: albums, albumCount: albums.count, isPartial: true)
        if songs.isEmpty { artist.songs = (try? await AppleMusic.bestSongs(by: name)) ?? [] }
        if artist.songs.isEmpty && albums.isEmpty { throw Failed() }
        artist.image = albums.first?.image ?? artist.songs.first?.image
        return artist
    }
}
