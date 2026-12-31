import Foundation

// What the listener keeps: their name, artists, playlists, shows and saved items. It's on the phone, and in their account
// once they sign in, in the same shape as on the site (see account.js and mergeLibrary.js), so both share it. Values stay
// as the site wrote them, so nothing it knows about them gets lost.
typealias Entry = [String: Any]

struct Playlist: Identifiable, Hashable {
    var id: String
    var name: String
    var songs: [Song]
}

struct Show: Identifiable, Hashable {
    var id: String
    var at: String // The time at the venue, such as 2027-01-04T19:00+09:00
    var city: String
    var venue: String
    var url: URL?
    var artist: String
    var artistID: String?
    var image: URL?
    var isNear = false

    // The day it is at the venue, wherever the listener is
    var day: Date? { try? Date("\(at.prefix(10))T00:00:00Z", strategy: .iso8601) }
    var dayText: String { day?.formatted(Date.FormatStyle(timeZone: .gmt).month(.abbreviated).day()) ?? "" }
    var isUpcoming: Bool { (day ?? .distantPast) > .now.addingTimeInterval(-86400) }

    var entry: Entry {
        var entry: Entry = ["id": id, "at": at, "city": city, "venue": venue, "artist": artist]
        entry["url"] = url?.absoluteString
        entry["artistId"] = artistID
        entry["image"] = image?.absoluteString
        return entry
    }
}

struct SavedItem: Identifiable, Hashable {
    var id: String // Its kind and ID, such as "album:0yO9QD2Ga7eUzqnNYsSSPo"
    var kind: String
    var title: String
    var by: String
    var image: URL?
    var url: URL?
    var album: Album?
}

@MainActor @Observable
final class Library {
    private(set) var name = ""
    private(set) var artists: [Entry] = []
    private(set) var playlistEntries: [Entry] = []
    private(set) var showEntries: [Entry] = []
    private(set) var savedEntries: [Entry] = [] // These two stay on the phone, as the site keeps them in the browser
    private(set) var plays: [Entry] = []
    @ObservationIgnored private var currentID: String? // The playlist new songs go to

    @ObservationIgnored private var syncedUser: String? // Whose account it was last saved to, and which save that was
    @ObservationIgnored private var rev = 0
    @ObservationIgnored private var changes = 0
    @ObservationIgnored private var sentChanges = 0
    @ObservationIgnored private(set) var isAdopted = false // Whether it took over what the site's version of the app kept

    @ObservationIgnored private let account: Account
    @ObservationIgnored private var waiting: Task<Void, Never>?
    @ObservationIgnored private var syncing: Task<Void, Error>?
    @ObservationIgnored private var lastCheck = Date.distantPast
    @ObservationIgnored var changed: () -> Void = {}

    static let longestName = 24

    init(account: Account) {
        self.account = account
        read()
    }

    // MARK: Following

    var followed: [Artist.Face] { artists.compactMap(Artist.Face.init) }
    func isFollowing(_ id: String) -> Bool { artists.contains { $0["id"] as? String == id } }
    func toggleFollow(_ artist: Artist.Face) {
        if isFollowing(artist.id) {
            artists.removeAll { $0["id"] as? String == artist.id }
        } else {
            var entry: Entry = ["id": artist.id, "name": artist.name]
            entry["image"] = artist.image?.absoluteString
            artists.append(entry)
        }
        edited()
    }

    func rename(_ next: String) {
        name = String(next.trimmingCharacters(in: .whitespacesAndNewlines).prefix(Self.longestName))
        edited()
    }

    // MARK: Songs

    var playlists: [Playlist] {
        playlistEntries.compactMap { entry in
            guard let id = entry["id"] as? String else { return nil }
            return Playlist(id: id, name: entry["name"] as? String ?? "Playlist", songs: Self.songs(entry).compactMap(Song.init(entry:)))
        }
    }
    // Every saved song once, the newest first.
    var songs: [Song] {
        var seen = Set<String>()
        return playlists.flatMap(\.songs).reversed().filter { seen.insert($0.id).inserted }
    }
    func hasSong(_ id: String) -> Bool { playlistEntries.contains { Self.songs($0).contains { $0["id"] as? String == id } } }

    // Without a playlist, it goes to the last one used, or starts the first.
    func add(_ song: Song, to id: String? = nil) {
        guard let place = playlistEntries.firstIndex(where: { $0["id"] as? String == id ?? currentID }) ?? playlistEntries.indices.last else {
            return createPlaylist(with: song)
        }
        var songs = Self.songs(playlistEntries[place])
        if !songs.contains(where: { $0["id"] as? String == song.id }) { songs.append(song.entry) }
        playlistEntries[place]["songs"] = songs
        currentID = playlistEntries[place]["id"] as? String
        edited()
    }

    func createPlaylist(named name: String? = nil, with song: Song? = nil) {
        let names = Set(playlists.map(\.name))
        let free = (1...).first { !names.contains("Playlist \($0)") }!
        let id = String(Int(Date.now.timeIntervalSince1970 * 1000), radix: 36) + String(UUID().uuidString.lowercased().prefix(4))
        playlistEntries.append(["id": id, "name": name ?? "Playlist \(free)", "songs": song.map { [$0.entry] } ?? []])
        currentID = id
        edited()
    }

    func renamePlaylist(_ id: String, to name: String) {
        guard let place = playlistEntries.firstIndex(where: { $0["id"] as? String == id }), !name.isEmpty else { return }
        playlistEntries[place]["name"] = name
        edited()
    }

    func deletePlaylist(_ id: String) {
        playlistEntries.removeAll { $0["id"] as? String == id }
        currentID = playlistEntries.last?["id"] as? String
        edited()
    }

    // From one playlist, or from all of them.
    func remove(_ song: String, from id: String? = nil) {
        for place in playlistEntries.indices where id == nil || playlistEntries[place]["id"] as? String == id {
            playlistEntries[place]["songs"] = Self.songs(playlistEntries[place]).filter { $0["id"] as? String != song }
        }
        edited()
    }

    private static func songs(_ playlist: Entry) -> [Entry] { playlist["songs"] as? [Entry] ?? [] }

    // MARK: Shows and saved items

    var shows: [Show] { showEntries.compactMap { Show(JSON($0)) }.filter(\.isUpcoming).sorted { $0.at < $1.at } }
    func isKept(_ show: Show) -> Bool { showEntries.contains { $0["id"] as? String == show.id } }
    func toggle(_ show: Show) {
        if isKept(show) { showEntries.removeAll { $0["id"] as? String == show.id } } else { showEntries.append(show.entry) }
        edited()
    }

    var saved: [SavedItem] { savedEntries.compactMap(SavedItem.init(entry:)) }
    func isSaved(_ album: Album) -> Bool { savedEntries.contains { $0["key"] as? String == "album:\(album.id)" } }
    func toggle(_ album: Album) {
        if isSaved(album) { return unsave("album:\(album.id)") }
        var entry: Entry = ["key": "album:\(album.id)", "kind": "album", "albumId": album.id, "name": album.name, "artist": album.artist]
        entry["artistId"] = album.artistID
        entry["image"] = album.image?.absoluteString
        entry["type"] = album.type
        entry["date"] = album.date?.formatted(.iso8601)
        entry["precision"] = album.precision
        entry["year"] = album.year
        savedEntries = Array(([entry] + savedEntries).prefix(300))
        edited(isAccount: false)
    }
    func isSaved(_ item: Reading.Item) -> Bool { savedEntries.contains { $0["key"] as? String == item.savedEntry["key"] as? String } }
    func toggle(_ item: Reading.Item) {
        let entry = item.savedEntry
        if isSaved(item), let key = entry["key"] as? String { return unsave(key) }
        savedEntries = Array(([entry] + savedEntries).prefix(300))
        edited(isAccount: false)
    }
    func unsave(_ key: String) {
        savedEntries.removeAll { $0["key"] as? String == key }
        edited(isAccount: false)
    }

    // MARK: History

    var history: [(song: Song, plays: Int)] { plays.compactMap { entry in Song(entry: entry).map { ($0, JSON(entry).plays.number ?? 1) } } }
    func remember(_ song: Song) {
        var entry = song.entry
        entry["plays"] = (plays.first { $0["id"] as? String == song.id }.flatMap { JSON($0).plays.number } ?? 0) + 1
        entry["at"] = Int(Date.now.timeIntervalSince1970 * 1000)
        plays = Array(([entry] + plays.filter { $0["id"] as? String != song.id }).prefix(50))
        edited(isAccount: false)
    }
    func clearHistory() {
        plays = []
        edited(isAccount: false)
    }

    // MARK: Keeping it

    private static var file: URL { URL.applicationSupportDirectory.appending(path: "library.json") }

    private func read() {
        guard let data = try? Data(contentsOf: Self.file), let kept = try? JSONSerialization.jsonObject(with: data) as? Entry else { return }
        name = kept["name"] as? String ?? ""
        fill(kept)
        savedEntries = kept["saved"] as? [Entry] ?? []
        plays = kept["plays"] as? [Entry] ?? []
        syncedUser = kept["user"] as? String
        rev = kept["rev"] as? Int ?? 0
        changes = kept["isChanged"] as? Bool == true ? 1 : 0
        isAdopted = true
    }

    private func write() {
        var kept = data
        kept["name"] = name
        kept["saved"] = savedEntries
        kept["plays"] = plays
        kept["user"] = syncedUser
        kept["rev"] = rev
        kept["isChanged"] = isChanged
        try? FileManager.default.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)
        if let data = try? JSONSerialization.data(withJSONObject: kept) { try? data.write(to: Self.file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) }
    }

    private var data: Entry { ["playlists": playlistEntries, "currentId": currentID ?? NSNull(), "artists": artists, "shows": showEntries] }
    private var isChanged: Bool { changes != sentChanges }

    private func fill(_ data: Entry) {
        playlistEntries = (data["playlists"] as? [Entry] ?? []).filter { $0["id"] is String && $0["songs"] is [Any] }
        currentID = data["currentId"] as? String
        artists = data["artists"] as? [Entry] ?? []
        showEntries = data["shows"] as? [Entry] ?? []
    }

    private func edited(isAccount: Bool = true, isFromWeb: Bool = false) {
        if isAccount { changes += 1 }
        write()
        if !isFromWeb { changed() }
        guard isAccount, account.user != nil else { return }
        waiting?.cancel()
        waiting = Task {
            try? await Task.sleep(for: .seconds(1.2)) // For the next change
            if !Task.isCancelled { try? await sync() }
        }
    }

    // MARK: The account

    // When the app comes back, for changes from other devices.
    func check() async {
        if account.user != nil, Date.now.timeIntervalSince(lastCheck) > 30 { try? await sync() }
    }

    // One at a time.
    func sync() async throws {
        let before = syncing
        let task = Task {
            _ = try? await before?.value
            try await syncNow()
        }
        syncing = task
        try await task.value
    }

    private func syncNow() async throws {
        guard let user = account.user?.id else { return }
        for _ in 0..<3 {
            let found = try await account.rows("profiles?select=name,data,rev&id=eq.\(user)").first
            guard account.user?.id == user else { return } // Signed out meanwhile
            let isMine = syncedUser == user
            guard let found, let theirRev = found.rev.number else {
                if syncedUser != nil, !isMine { empty() } // The last person's, whose sign-in ran out
                let sent = changes
                _ = try await account.rows("profiles", method: "POST", body: ["id": user, "name": name, "data": data])
                saved(user, rev: 1, sent)
                break
            }
            if !isMine || theirRev != rev {
                let theirs = found.data.value as? Entry ?? [:]
                let theirName = found.name.text ?? ""
                // Someone else's leftovers stay out of it. Changes from before signing in, or made offline, go in.
                let keepsMine = isMine ? isChanged : syncedUser == nil
                if keepsMine {
                    let mine = data
                    fill(Self.merge(mine, theirs))
                    if !isMine {
                        if !theirName.isEmpty { name = theirName }
                        if !(data as NSDictionary).isEqual(to: theirs) || name != theirName { changes += 1 }
                    }
                } else {
                    if syncedUser != nil, !isMine { empty() }
                    fill(theirs)
                    name = theirName
                    sentChanges = changes
                }
                syncedUser = user
                rev = theirRev
                write()
                changed()
            }
            if !isChanged { break }
            // Only over the save it started from. If another device got in first, it goes again.
            let sent = changes
            let done = try await account.rows("profiles?id=eq.\(user)&rev=eq.\(rev)&select=rev", method: "PATCH", body: [
                "name": name, "data": data, "rev": rev + 1, "updated_at": Date.now.formatted(.iso8601),
            ])
            guard account.user?.id == user else { return }
            if done.isEmpty { continue }
            saved(user, rev: rev + 1, sent)
            if !isChanged { break } // Or something changed while it was saving
        }
        lastCheck = .now
    }

    private func saved(_ user: String, rev: Int, _ sent: Int) {
        syncedUser = user
        self.rev = rev
        sentChanges = sent
        write()
    }

    private func empty() {
        fill([:])
        name = ""
        savedEntries = []
        plays = []
        syncedUser = nil
        rev = 0
        sentChanges = changes
    }

    // Takes their things off the phone, once they're safely in the account.
    func signOut() async throws {
        waiting?.cancel()
        try await sync()
        if isChanged { throw Site.Failed() }
        await account.leave()
        empty()
        write()
        changed()
    }

    // What they kept stays on the phone.
    func deleteAccount() async throws {
        waiting?.cancel()
        try await account.delete()
        syncedUser = nil
        rev = 0
        write()
    }

    // Two devices' libraries as one, keeping everything either has. `mine` wins where they differ.
    nonisolated static func merge(_ mine: Entry, _ theirs: Entry) -> Entry {
        func list(_ entry: Entry, _ key: String) -> [Entry] { entry[key] as? [Entry] ?? [] }
        func both(_ first: [Entry], _ second: [Entry]) -> [Entry] {
            let ids = Set(first.compactMap { $0["id"] as? String })
            return first + second.filter { !ids.contains($0["id"] as? String ?? "") }
        }
        let others = list(theirs, "playlists")
        let playlists = list(mine, "playlists").map { playlist in
            guard let other = others.first(where: { $0["id"] as? String == playlist["id"] as? String }) else { return playlist }
            var playlist = playlist
            playlist["songs"] = both(list(playlist, "songs"), list(other, "songs"))
            return playlist
        }
        return [
            "playlists": both(playlists, others), "currentId": (mine["currentId"] as? String ?? theirs["currentId"] as? String) as Any? ?? NSNull(),
            "artists": both(list(mine, "artists"), list(theirs, "artists")), "shows": both(list(mine, "shows"), list(theirs, "shows")),
        ]
    }

    // MARK: The web screens

    // The same things under the names the site keeps them by.
    var forWeb: Entry {
        ["profile": ["name": name], "playlists": ["playlists": playlistEntries, "currentId": currentID as Any? ?? NSNull()], "artists": artists,
         "savedShows": showEntries, "savedItems": savedEntries, "recentPlays": plays]
    }

    // Something changed on a web screen.
    func hear(_ key: String, _ value: Any) {
        guard let before = forWeb[key], !(before as AnyObject).isEqual(value) else { return }
        take(key, value)
        edited(isAccount: !["savedItems", "recentPlays"].contains(key), isFromWeb: true)
    }

    private func take(_ key: String, _ value: Any) {
        switch key {
        case "profile": name = (value as? Entry)?["name"] as? String ?? name
        case "playlists":
            guard let value = value as? Entry, let list = value["playlists"] as? [Entry] else { return }
            playlistEntries = list
            currentID = value["currentId"] as? String
        case "artists": artists = value as? [Entry] ?? artists
        case "savedShows": showEntries = value as? [Entry] ?? showEntries
        case "savedItems": savedEntries = value as? [Entry] ?? savedEntries
        case "recentPlays": plays = value as? [Entry] ?? plays
        default: break
        }
    }

    // Once, from the app's earlier version, which was only the site.
    func adopt(_ values: JSON) async {
        guard !isAdopted else { return }
        isAdopted = true
        let mine = (data, name, savedEntries, plays)
        for key in forWeb.keys { if let value = values[key].value, !(value is NSNull) { take(key, value) } }
        fill(Self.merge(mine.0, data))
        if !mine.1.isEmpty { name = mine.1 }
        savedEntries = mine.2 + savedEntries
        plays = mine.3 + plays
        if syncedUser == nil, let user = values.accountSynced.user.text {
            syncedUser = user
            rev = values.accountSynced.rev.number ?? 0
        }
        edited()
        await account.adopt(values.account)
        try? await sync()
    }
}

// MARK: Reading entries

extension Song {
    init?(entry: Entry) {
        let json = JSON(entry)
        guard let id = json.id.text, let name = json.name.text else { return nil }
        self.init(id: id, name: name, artist: json.artist.text ?? "", artistID: json.artistId.text, albumID: json.albumId.text, image: json.image.asURL,
                  streams: json.streams.number.flatMap { $0 > 0 ? $0 : nil }, preview: json.preview.asURL, apple: json.apple.asURL, albumName: json.album.text)
    }

    var entry: Entry {
        var entry: Entry = ["id": id, "name": name, "artist": artist, "streams": streams ?? 0]
        entry["artistId"] = artistID
        entry["albumId"] = albumID
        if albumID == nil { entry["album"] = albumName }
        entry["image"] = image?.absoluteString
        entry["apple"] = apple?.absoluteString
        entry["preview"] = preview?.absoluteString
        return entry
    }
}

extension Artist {
    // An artist in a list, such as those the listener follows.
    struct Face: Identifiable, Hashable {
        var id: String
        var name: String
        var image: URL?
        var ref: ArtistRef { ArtistRef(id: id, name: name) }

        init(id: String, name: String, image: URL?) { (self.id, self.name, self.image) = (id, name, image) }
        init?(_ entry: Entry) {
            guard let id = entry["id"] as? String, let name = entry["name"] as? String else { return nil }
            self.init(id: id, name: name, image: (entry["image"] as? String).flatMap { URL(string: $0) })
        }
    }
}

extension Show {
    init?(_ json: JSON) {
        guard let id = json.id.text, let at = json.at.text else { return nil }
        self.init(id: id, at: at, city: json.city.text ?? "", venue: json.venue.text ?? "", url: json.url.asURL ?? URL(string: "https://open.spotify.com/concert/\(id)"),
                  artist: json.artist.text ?? "", artistID: json.artistId.text, image: json.image.asURL)
    }
}

extension Reading.Item {
    // The same as the site keeps (savedItems.js).
    var savedEntry: Entry {
        switch self {
        case .story(let story):
            var entry: Entry = ["key": "story:\(story.id)", "kind": "story", "id": story.id, "url": story.url.absoluteString, "title": story.title, "description": story.description,
                                "site": story.site, "published": story.published.formatted(.iso8601)]
            entry["image"] = story.image?.absoluteString
            entry["photo"] = story.photo?.absoluteString
            return entry
        case .clip(let clip):
            let kind = clip.isPodcast ? "podcast" : "video"
            var entry: Entry = ["key": "\(kind):\(clip.id)", "kind": kind, "id": clip.id, "source": clip.isPodcast ? "podcast" : "youtube", "url": clip.url.absoluteString, "title": clip.title,
                                "show": clip.show, "published": clip.published.formatted(.iso8601)]
            entry["image"] = clip.image?.absoluteString
            entry["views"] = clip.views
            entry["minutes"] = clip.minutes
            if clip.isPodcast, let film = clip.film {
                var video: Entry = ["site": film.site, "id": film.id]
                video["title"] = film.title
                video["published"] = film.published?.formatted(.iso8601)
                if film.isOther { video["isOther"] = true }
                entry["video"] = video
            }
            return entry
        }
    }
}

extension SavedItem {
    init?(entry: Entry) {
        let json = JSON(entry)
        guard let key = json.key.text, let kind = json.kind.text, let title = json.title.text ?? json.name.text else { return nil }
        var album: Album?
        if kind == "album", let id = json.albumId.text {
            album = Album(id: id, name: title, artist: json.artist.text ?? "", artistID: json.artistId.text, image: json.image.asURL, type: json.type.text,
                          date: json.date.asDate, precision: json.precision.text, year: json.year.number)
        }
        self.init(id: key, kind: kind, title: title, by: json.artist.text ?? json.show.text ?? json.site.text ?? "", image: json.image.asURL ?? json.photo.asURL, url: json.url.asURL, album: album)
    }
}
