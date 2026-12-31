import Foundation

// Finds songs on Apple Music for their 30-second previews and links, with Apple's public lookup. It needs no key.
// The same matching as the site's appleMusic.js.
enum AppleMusic {
    static func plain(_ text: String) -> String {
        text.decomposedStringWithCompatibilityMapping
            .replacing(#/ - (single|ep|from .*)$/#.ignoresCase(), with: "")
            .replacing(#/[(\[](feat|ft|with)\b.*?[)\]]/#.ignoresCase(), with: "")
            .lowercased().replacingOccurrences(of: "&", with: "and")
            .filter { $0.isLetter || $0.isNumber }
            .folding(options: .diacriticInsensitive, locale: nil)
    }
    // Without its edition, such as "(Deluxe)"
    private static func short(_ text: String) -> String {
        let short = text.replacing(#/\(.*?\)|\[.*?\]/#, with: "").trimmingCharacters(in: .whitespaces)
        return short.isEmpty ? text : short
    }
    static func base(_ text: String) -> String { plain(short(text)) }

    private static func ask(_ path: String, _ values: [String: String]) async throws -> [JSON] {
        var parts = URLComponents(string: "https://itunes.apple.com/\(path)")!
        parts.queryItems = values.merging(["country": "US"]) { mine, _ in mine }.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) }
        // "+" would be read as a space
        parts.percentEncodedQuery = parts.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        return try await Site.fetch(parts.url!).results.list
    }

    // Apple's searches leave out most explicit releases, but an artist's own list includes them.
    private static func list(_ entity: String, by artist: String) async throws -> [JSON] {
        guard let id = try await findArtist(artist) else { return [] }
        return try await ask("lookup", ["id": String(id), "entity": entity, "limit": "200"])
    }

    static func findArtist(_ name: String) async throws -> Int? {
        try await ask("search", ["term": name, "entity": "musicArtist", "limit": "5"]).first { plain($0.artistName.text ?? "") == plain(name) }?.artistId.number
    }

    // One question for all of them. `most` is for each.
    static func lookUp(_ ids: [Int], _ entity: String, most: Int, sort: String?) async throws -> [JSON] {
        var values = ["id": ids.map(String.init).joined(separator: ","), "entity": entity, "limit": String(most)]
        values["sort"] = sort
        return try await ask("lookup", values)
    }

    private static func isBy(_ song: JSON, _ artist: String) -> Bool {
        plain(song.artistName.text ?? "").contains(plain(artist)) || plain((song.trackName.text ?? "").filter { !"()[]".contains($0) }).contains(plain(artist))
    }

    private static func findAlbum(_ album: Album, count: Int) async throws -> JSON? {
        func score(_ found: JSON) -> Int {
            (plain(found.collectionName.text ?? "") == plain(album.name) ? 4 : 0) + (found.collectionExplicitness.text == "explicit" ? 2 : 0) + (found.trackCount.number == count ? 1 : 0)
        }
        func best(_ found: [JSON]) -> JSON? {
            found.filter { base($0.collectionName.text ?? "") == base(album.name) && plain($0.artistName.text ?? "").contains(plain(album.artist)) && $0.collectionId.exists }
                .max { score($0) < score($1) }
        }
        if let found = best(try await list("album", by: album.artist)) { return found }
        return best(try await ask("search", ["term": "\(short(album.name)) \(album.artist)", "entity": "song", "limit": "50"]))
    }

    private static func songs(on album: Album, count: Int) async throws -> [JSON] {
        guard !album.artist.isEmpty, let id = try await findAlbum(album, count: count)?.collectionId.number else { return [] }
        return try await ask("lookup", ["id": String(id), "entity": "song", "limit": "200"]).filter { $0.wrapperType.text == "track" && $0.kind.text == "song" }
    }

    // An album's songs with their previews added.
    static func addPreviews(to tracks: [Song], on album: Album) async throws -> [Song] {
        let found = try await songs(on: album, count: tracks.count)
        guard !found.isEmpty else { return tracks }
        return tracks.enumerated().map { index, track in
            let match = found.first { plain($0.trackName.text ?? "") == plain(track.name) }
                ?? (found.count == tracks.count ? found[index] : found.first { base($0.trackName.text ?? "") == base(track.name) })
            return add(match, to: track)
        }
    }

    // The songs themselves, without streams, for when the site can't count an album.
    static func tracks(of album: Album) async throws -> [Song] {
        if album.id.hasPrefix("apple-") {
            return try await ask("lookup", ["id": String(album.id.dropFirst(6)), "entity": "song", "limit": "200"]).filter { $0.kind.text == "song" }
                .compactMap { song($0, image: album.image, albumID: nil, artistID: album.artistID) }
        }
        return try await songs(on: album, count: 0).compactMap { song($0, image: album.image, albumID: album.id, artistID: album.artistID) }
    }

    static func bestSongs(by artist: String) async throws -> [Song] {
        var seen = Set<String>()
        return Array(try await list("song", by: artist)
            .filter { $0.kind.text == "song" && $0.previewUrl.exists && $0.trackExplicitness.text != "cleaned" && isBy($0, artist) }
            .filter { seen.insert(base($0.trackName.text ?? "")).inserted }
            .compactMap { song($0, image: nil, albumID: nil, artistID: nil) }.prefix(10))
    }

    // An artist's songs with their previews added.
    static func addPreviews(to tracks: [Song], by artist: String) async throws -> [Song] {
        let all = try await list("song", by: artist)
        func find(_ songs: [JSON], _ track: Song) -> JSON? {
            songs.filter { $0.previewUrl.exists && isBy($0, artist) && base($0.trackName.text ?? "") == base(track.name) }
                .max { score($0, track) < score($1, track) }
        }
        func score(_ song: JSON, _ track: Song) -> Int { (plain(song.trackName.text ?? "") == plain(track.name) ? 2 : 0) + (song.trackExplicitness.text != "cleaned" ? 1 : 0) }
        var result: [Song] = []
        for track in tracks {
            var match = track.preview == nil ? find(all, track) : nil
            if match == nil && track.preview == nil {
                match = (try? await ask("search", ["term": "\(short(track.name)) \(artist)", "entity": "song", "limit": "25"])).flatMap { find($0, track) }
            }
            result.append(add(match, to: track))
        }
        return result
    }

    private static func add(_ found: JSON?, to track: Song) -> Song {
        var track = track
        track.preview = track.preview ?? found?.previewUrl.asURL
        track.apple = track.apple ?? found?.trackViewUrl.asURL
        return track
    }

    private static func song(_ json: JSON, image: URL?, albumID: String?, artistID: String?) -> Song? {
        guard let id = json.trackId.number, let name = json.trackName.text else { return nil }
        let art = json.artworkUrl100.text.flatMap { URL(string: $0.replacingOccurrences(of: "100x100bb", with: "600x600bb")) }
        return Song(id: "apple-\(id)", name: name, artist: json.artistName.text ?? "", artistID: artistID, albumID: albumID, image: image ?? art, preview: json.previewUrl.asURL, apple: json.trackViewUrl.asURL, albumName: json.collectionName.text)
    }

    static func search(_ name: String, _ artist: String) -> URL {
        var parts = URLComponents(string: "https://music.apple.com/us/search")!
        parts.queryItems = [URLQueryItem(name: "term", value: "\(name) \(artist)")]
        return parts.url!
    }
}
