import Foundation

// Works out which song or album a headline is about, with Apple's free lookup. The same rules as the site's
// storyMatch.js and StoryMusic.jsx.
struct StoryMusic {
    var name: String
    var kind: String
    var artist: String?
    var image: URL?
    var songs: [Song]
    var route: Route

    private struct Release { var id: Int; var name: String; var type: String; var artist: String; var by: Artist.Face; var at: Date; var image: URL?; var url: URL? }
    private struct Track { var song: Song; var by: Artist.Face; var album: Album? }

    private static let released = #"\b(drops?|dropped|releases?|released|shares?|shared|unveils?|debuts?|premieres?|returns? with|is out|out now|surprise)\b"#
    private static let notYet = #"\b(teases?|teased|announces?|announced|upcoming|will|plans?|to (drop|release|share)|delays?|delayed|unreleased album)\b"#
    private static let anyMusic = #"\b(songs?|singles?|tracks?|albums?|mixtapes?|eps?|tapes?|projects?|music|freestyles?|remix|videos?)\b"#
    private static let anySong = #"\b(songs?|singles?|tracks?|freestyles?|remix|videos?|verses?)\b"#
    private static let anyAlbum = #"\b(albums?|mixtapes?|eps?|tapes?|projects?|lps?)\b"#
    private static let live = #"[(\[](live|mixed|dj mix|sped up|slowed|acoustic|instrumental|karaoke)\b|\bdj mix\b|\(.* mix\)"# // Not the original

    private static func has(_ text: String, _ pattern: String) -> Bool { text.range(of: pattern, options: [.regularExpression, .caseInsensitive]) != nil }
    private static func simple(_ text: String) -> String {
        text.folding(options: .diacriticInsensitive, locale: nil).lowercased().replacing(#/[‘’]/#, with: "'").replacing(#/[“”]/#, with: "\"")
    }
    private static func escaped(_ text: String) -> String { NSRegularExpression.escapedPattern(for: text) }
    private static func isSaid(_ name: String, _ text: String) -> Bool { has(text, "(?<![a-z0-9])\(escaped(name))(?![a-z0-9])") }
    private static func isQuoted(_ name: String, _ text: String) -> Bool { has(text, "['\"]\(escaped(name))[,.!?]?['\"]") }
    // What a headline would call it: no edition, guests, or "Mixtape" at the end
    private static func names(_ name: String) -> Set<String> {
        let short = simple(name).replacing(#/\s*[(\[].*?[)\]]/#, with: "").replacing(#/ - (single|ep)$/#, with: "").trimmingCharacters(in: .whitespaces)
        return Set([short, short.replacing(#/ (mixtape|album|ep|deluxe)$/#, with: "")]).filter { !$0.isEmpty }
    }

    @MainActor private static var faces: [Artist.Face] = []
    @MainActor private static var kept: [String: StoryMusic?] = [:]

    @MainActor static func find(_ story: Story) async -> StoryMusic? {
        if let found = kept[story.id] { return found }
        let title = simple(story.title)
        let isRelease = has(title, released) && has(title, anyMusic) && !has(title, notYet)
        let isQuoting = has(story.title.replacing(#/(\w)[’'](?=\w|\s|$)/#) { $0.1 }, #"[‘’“”"]|(^|\s)'"#) // Not just an apostrophe
        guard !story.isSerious, isQuoting || isRelease else { return nil }
        do {
            if faces.isEmpty { faces = (try? await Site.fetchFaces()) ?? [] }
            let artists = artists(in: story, title)
            guard !artists.isEmpty else { return nil }
            let found = try await look(story, title, artists, isRelease: isRelease)
            kept[story.id] = .some(found)
            return found
        } catch { return nil }
    }

    // Those the headline names, the first one first.
    @MainActor private static func artists(in story: Story, _ title: String) -> [Artist.Face] {
        var found: [(at: String.Index, face: Artist.Face)] = []
        for face in faces where isSaid(simple(face.name), title) { if let at = title.range(of: simple(face.name)) { found.append((at.lowerBound, face)) } }
        for name in story.about where !found.contains(where: { simple($0.face.name) == simple(name) }) {
            if let at = title.range(of: simple(name)) { found.append((at.lowerBound, Artist.Face(id: "name:\(name)", name: name, image: nil))) }
        }
        let sorted = found.sorted { ($0.at, -$0.face.name.count) < ($1.at, -$1.face.name.count) }.map(\.face)
        return Array(sorted.filter { face in !sorted.contains { $0.name.count > face.name.count && isSaid(simple(face.name), simple($0.name)) } }.prefix(2))
    }

    @MainActor private static func look(_ story: Story, _ title: String, _ artists: [Artist.Face], isRelease: Bool) async throws -> StoryMusic? {
        var ids: [(id: Int, by: Artist.Face)] = []
        for artist in artists { if let id = try await AppleMusic.findArtist(artist.name) { ids.append((id, artist)) } }
        if !ids.isEmpty {
            let all = ids.map(\.id)
            async let songList = AppleMusic.lookUp(all, "song", most: 100, sort: nil)
            async let albumList = AppleMusic.lookUp(all, "album", most: 200, sort: "recent")
            let (songs, albums) = try await (songList, albumList)
            func art(_ json: JSON) -> URL? { json.artworkUrl100.text.flatMap { URL(string: $0.replacingOccurrences(of: "100x100bb", with: "600x600bb")) } }
            func known(_ by: Artist.Face) -> String? { by.id.hasPrefix("name:") ? nil : by.id }

            let tracks = songs.compactMap { json -> Track? in
                guard json.kind.text == "song", json.trackExplicitness.text != "cleaned", let id = json.trackId.number, let name = json.trackName.text, let preview = json.previewUrl.asURL,
                      let by = ids.first(where: { $0.id == json.artistId.number })?.by else { return nil }
                let artist = json.artistName.text ?? by.name
                let album = json.collectionId.number.map { Album(id: "apple-\($0)", name: json.collectionName.text ?? "", artist: artist, artistID: known(by), image: art(json), date: json.releaseDate.asDate, precision: "DAY", apple: json.collectionViewUrl.asURL) }
                return Track(song: Song(id: "apple-\(id)", name: name, artist: artist, artistID: known(by), image: art(json), preview: preview, apple: json.trackViewUrl.asURL, albumName: json.collectionName.text), by: by, album: album)
            }
            let releases = albums.compactMap { json -> Release? in
                guard json.wrapperType.text == "collection", let id = json.collectionId.number, let full = json.collectionName.text, let at = json.releaseDate.asDate,
                      let by = ids.first(where: { $0.id == json.artistId.number })?.by ?? ids.first(where: { AppleMusic.plain(json.artistName.text ?? "").contains(AppleMusic.plain($0.by.name)) })?.by else { return nil }
                let type = full.hasSuffix(" - Single") ? "Single" : full.hasSuffix(" - EP") ? "EP" : "Album"
                return Release(id: id, name: full.replacingOccurrences(of: " - \(type)", with: ""), type: type, artist: json.artistName.text ?? by.name, by: by, at: at, image: art(json), url: json.collectionViewUrl.asURL)
            }

            let body = simple(story.description), taken = Set(artists.map { simple($0.name) })
            func age(_ release: Release) -> Double { story.published.timeIntervalSince(release.at) / 86400 }
            func score(_ name: String, album: String = "", release: Release?) -> Double {
                if has(name, live) || has(album, live) { return 0 }
                let best = names(name).map { name -> Double in
                    if taken.contains(name) { return 0 }
                    if isQuoted(name, title) { return 6 }
                    // Without quotes, plain words like "years" mean nothing, unless it just came out.
                    if let release, isRelease, abs(age(release)) < 30, name.count > 4, isSaid(name, title) { return 5 }
                    return isQuoted(name, body) ? 2 : 0
                }.max() ?? 0
                if best == 0 { return 0 }
                let isAlbum = release.map { $0.type != "Single" } ?? false
                return best + (has(title, anySong) && release == nil ? 1.5 : 0) + (has(title, anyAlbum) && isAlbum ? 2 : 0) + (isAlbum ? 0.5 : release == nil ? 0.2 : 0)
            }
            let song = tracks.map { ($0, score($0.song.name, album: $0.song.albumName ?? "", release: nil)) }.filter { $0.1 > 0 }.max { $0.1 < $1.1 }
            var release = releases.map { ($0, score($0.name, release: $0)) }.filter { $0.1 > 0 }.max { $0.1 < $1.1 }
            if let song, song.1 >= release?.1 ?? 0, let album = song.0.album {
                return StoryMusic(name: song.0.song.name, kind: "Song", artist: song.0.song.artist, image: song.0.song.image, songs: [song.0.song], route: .album(album))
            }
            // It came out but isn't named: what the artist put out that week. An older one would be wrong.
            if release == nil, isRelease { release = releases.filter { !has($0.name, live) && age($0) > -2 && age($0) < 8 }.max { $0.at < $1.at }.map { ($0, 1) } }
            if let release = release?.0 {
                let album = Album(id: "apple-\(release.id)", name: release.name, artist: release.artist, artistID: known(release.by), image: release.image, type: release.type, date: release.at, precision: "DAY", apple: release.url)
                let songs = ((try? await AppleMusic.tracks(of: album)) ?? []).filter { $0.preview != nil }
                return StoryMusic(name: release.name, kind: release.type, artist: release.artist, image: release.image, songs: songs, route: .album(album))
            }
        }
        // Something came out that Apple doesn't list yet: the artist's page is the closest thing.
        guard isRelease, let artist = artists.first, !artist.id.hasPrefix("name:") else { return nil }
        return StoryMusic(name: artist.name, kind: "Artist", image: artist.image, songs: [], route: .artist(artist.ref))
    }
}
