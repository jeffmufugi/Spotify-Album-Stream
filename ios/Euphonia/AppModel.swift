import SwiftUI

enum AppTab: String, CaseIterable, Hashable {
    case discover, culture, you, versus, search

    var title: String { rawValue.capitalized }
    // The site's page for it
    var path: String {
        switch self {
        case .discover: "/"
        case .culture: "/culture"
        case .you: "/you"
        case .versus: "/vs"
        case .search: "/search"
        }
    }
}

enum Route: Hashable {
    case album(Album), artist(ArtistRef), versus(ArtistRef?, ArtistRef?), library(LibraryPart), web(String)
}

// Where the visitor is in each tab, and the charts every screen shares.
@MainActor @Observable
final class AppModel {
    var tab = AppTab.discover
    var routes: [AppTab: [Route]] = [:]
    private(set) var charts = Site.keptCharts()
    private(set) var hasFailed = false
    private(set) var daily: [String: Int] = [:] // Streams in the past day, by ID
    let player = Player()
    let account: Account
    let library: Library
    let culture = Culture()
    let game = StreamGame()
    var isSigningIn = false
    @ObservationIgnored private var adopted: WebPage? // Only for taking over what the app's first version kept
    @ObservationIgnored private var pushed: [Weak] = [] // The web pages that are open
    @ObservationIgnored private var checked = Date.distantPast
    private struct Weak { weak var page: WebPage? }

    init() {
        account = Account()
        library = Library(account: account)
        player.played = { [library] in library.remember($0) }
        library.changed = { [weak self] in self?.updatePages() }
        game.changed = { [weak self] in self?.updatePages() }
        var last = account.user
        account.changed = { [weak self] in
            guard let self else { return }
            if account.user == last { return updatePages() }
            last = account.user
            livePages.forEach { $0.restart() }
        }
        // The earlier version of the app was only the site, so what it kept is in a web page.
        if !library.isAdopted {
            adopted = WebPage("/privacy", tab: .you, app: self)
            adopted?.start()
        }
        Task { await account.checkAdmin() }
    }

    // MARK: The web screens

    func add(_ page: WebPage) { pushed = pushed.filter { $0.page != nil } + [Weak(page: page)] }
    private var livePages: [WebPage] { [adopted].compactMap(\.self) + pushed.compactMap(\.page) }
    private func updatePages(except page: WebPage? = nil) { for other in livePages where other !== page { other.update() } }

    // What they start with, as JavaScript.
    var forWeb: String {
        let values: Entry = ["isNew": !library.isAdopted, "account": account.forWeb ?? NSNull(), "library": library.forWeb.merging(game.entries) { $1 }]
        guard let data = try? JSONSerialization.data(withJSONObject: values) else { return "{ isNew: true }" }
        return String(decoding: data, as: UTF8.self)
    }

    func heard(_ key: String, _ value: Any, from page: WebPage) {
        game.hear(key, value)
        library.hear(key, value)
        updatePages(except: page)
    }

    func adopt(_ values: JSON) {
        guard !library.isAdopted else { return updatePages() }
        for key in StreamGame.keys { if let value = values[key].value { game.hear(key, value) } }
        Task {
            await library.adopt(values)
            updatePages()
            adopted = nil
        }
    }

    // While the app is open: changes from other devices, and a sign-in that's about to run out.
    func keepFresh() async {
        while !Task.isCancelled {
            await library.check()
            if account.user != nil { _ = try? await account.current() }
            try? await Task.sleep(for: .seconds(60))
        }
    }

    // The charts change once a day, so once an hour is plenty.
    func loadCharts(isForced: Bool = false) async {
        guard isForced || charts == nil || Date.now.timeIntervalSince(checked) > 3600 else { return }
        do {
            charts = try await Site.fetchCharts()
            checked = .now
            hasFailed = false
            daily = (try? await Site.fetchDaily()) ?? daily
        } catch {
            hasFailed = charts == nil
        }
    }

    func show(_ route: Route, in tab: AppTab? = nil) {
        player.isOpen = false
        routes[tab ?? self.tab, default: []].append(route)
    }

    // Tapping the tab that's already open goes back to its start, and then to its top.
    func choose(_ next: AppTab) {
        if next != tab { return tab = next }
        if routes[tab]?.isEmpty == false { return routes[tab] = [] }
        tops[tab, default: 0] += 1
    }
    private(set) var tops: [AppTab: Int] = [:]

    // The page on screen, for its section menu. While one slides over another, both are.
    var sections: PageSections? { pages.last }
    private var pages: [PageSections] = []
    func open(_ page: PageSections) { pages = pages.filter { $0 !== page } + [page] }
    func close(_ page: PageSections) {
        page.isOpen = false
        pages.removeAll { $0 === page }
    }

    func versus(_ artist: ArtistRef) { show(.versus(artist, nil)) }
    func startVersus() {
        routes[.versus] = []
        tab = .versus
    }

    // A link to one of the site's own pages.
    func open(_ url: URL, from tab: AppTab) {
        let values = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        func value(_ name: String) -> String? { values.first { $0.name == name }?.value }
        let id = value("id")
        switch (url.path(), id) {
        case ("/album", let id?): show(.album(known(id) ?? Album(id: id, name: "", artist: "")), in: tab)
        case ("/artistinfo", let id?): show(.artist(ArtistRef(id: id, name: charts?.albums.first { $0.artistID == id }?.artist)), in: tab)
        case ("/vs", _) where value("a") != nil || value("b") != nil:
            show(.versus(value("a").map { ArtistRef(id: $0) }, value("b").map { ArtistRef(id: $0) }), in: tab)
        default:
            guard let other = AppTab.allCases.first(where: { $0.path == url.path() }) else { return }
            if let query = url.query(), !query.isEmpty { return show(.web("\(url.path())?\(query)"), in: tab) }
            routes[other] = []
            self.tab = other
        }
    }

    // The album a song is on. Without a Spotify one, Apple's, whose number is in the song's link: /album/name/123?i=456
    func album(of song: Song) -> Album? {
        if let id = song.albumID { return known(id) ?? Album(id: id, name: "", artist: song.artist, artistID: song.artistID, image: song.image) }
        guard let link = song.apple, link.path().contains("/album/"), let id = Int(link.lastPathComponent), let name = song.albumName else { return nil }
        var page = URLComponents(url: link, resolvingAgainstBaseURL: false)
        page?.query = nil // Without it, the link is to the album and not the song
        return Album(id: "apple-\(id)", name: name, artist: song.artist, artistID: song.artistID, image: song.image, apple: page?.url ?? link)
    }
    func showAlbum(of song: Song) {
        guard let album = album(of: song) else { return }
        if case .album(let open)? = routes[tab]?.last, open.id == album.id { return player.isOpen = false } // It's right behind the player
        show(.album(album))
    }

    func known(_ id: String) -> Album? { charts?.albums.first { $0.id == id } }
}
