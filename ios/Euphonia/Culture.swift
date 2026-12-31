import Foundation

// What Culture shows: music news, videos and podcasts, picked by the site's server.
struct Story: Identifiable, Hashable {
    struct Post: Hashable { var site: String; var url: URL; var by: String?; var text: String? }
    struct Page: Hashable { var site: String; var url: URL; var label: String? }
    var id: String
    var url: URL
    var title: String
    var description: String
    var excerpt: [String]
    var site: String
    var isSerious: Bool // Sad news gets no picture in the top stories
    var image: URL?
    var photo: URL? // A smaller one, for the story itself
    var published: Date
    var about: [String]
    var film: Clip.Film?
    var post: Post?
    var page: Page?
}

// A video, or an episode of a podcast.
struct Clip: Identifiable, Hashable {
    struct Film: Hashable {
        var site: String
        var id: String
        var title: String?
        var published: Date?
        var isOther = false // Not this episode, but the show's last one on video

        var still: URL? { site == "YouTube" ? YouTube.still(id) : nil }
        var player: URL { site == "YouTube" ? YouTube.player(id) : URL(string: "https://open.spotify.com/embed/show/\(id)/video?theme=0")! }
    }
    var id: String
    var isPodcast: Bool
    var url: URL
    var title: String
    var show: String
    var published: Date
    var views: Int?
    var minutes: Int?
    var image: URL?
    var film: Film?

    var film16x9: Film? { isPodcast ? film.flatMap { $0.isOther ? nil : $0 } : Film(site: "YouTube", id: id, title: title) }
    // Apple's own player, for listening
    var listen: URL { URL(string: url.absoluteString.replacingOccurrences(of: "//podcasts.", with: "//embed.podcasts.") + (url.query() == nil ? "?" : "&") + "theme=light") ?? url }
    var byline: String {
        [show, published.ago, views.map { "\($0.short) views" }, minutes.map { "\($0) min" }, isPodcast && film?.isOther == false ? "on video" : nil].compactMap { $0 }.joined(separator: " · ")
    }
}

enum YouTube {
    static func still(_ id: String) -> URL { URL(string: "https://i.ytimg.com/vi/\(id)/hq720.jpg")! }
    static func player(_ id: String) -> URL { URL(string: "https://www.youtube-nocookie.com/embed/\(id)?autoplay=1&playsinline=1&rel=0")! }
}

extension Date {
    // "3h ago"
    var ago: String {
        let minutes = max(1, Int((Date.now.timeIntervalSince(self) / 60).rounded()))
        if minutes < 60 { return "\(minutes)m ago" }
        let hours = Int((Double(minutes) / 60).rounded()), days = Int((Double(hours) / 24).rounded())
        return hours < 24 ? "\(hours)h ago" : days < 60 ? "\(days)d ago" : days < 365 ? "\(Int((Double(days) / 30).rounded()))mo ago" : "\(days / 365)y ago"
    }
}

extension Site {
    static func fetchStories() async throws -> [Story] {
        try await fetch(address("/api/news")).stories.list.compactMap { json -> Story? in
            guard let id = json.id.text, let url = json.url.asURL, let title = json.title.text, let published = json.published.asDate else { return nil }
            let media = json.media
            return Story(
                id: id, url: url, title: title, description: json.description.text ?? "", excerpt: json.excerpt.list.compactMap(\.text), site: json.site.text ?? "",
                isSerious: json.isSerious.value as? Bool ?? false, image: json.image.text.flatMap(sharper), photo: json.photo.text.flatMap(sharper), published: published,
                about: json.about.list.compactMap(\.text), film: media.video.id.text.map { Clip.Film(site: "YouTube", id: $0, title: media.video.title.text?.trimmingCharacters(in: .whitespaces)) },
                post: media.post.url.asURL.map { Story.Post(site: media.post.site.text ?? "", url: $0, by: media.post.by.text, text: media.post["text"].text) },
                page: media.page.url.asURL.map { Story.Page(site: media.page.site.text ?? "", url: $0, label: media.page.label.text) }
            )
        }
    }

    // Complex sends its photos in any width.
    private static func sharper(_ image: String) -> URL? {
        URL(string: image.hasPrefix("https://images.complex.com/") ? image.replacing(#/\bw_1200\b/#, with: "w_1800") : image)
    }

    // The slideshow's are in the list too.
    static func fetchClips() async throws -> (slides: [Clip], videos: [Clip]) {
        let json = try await fetch(address("/api/videos"))
        let videos = json.videos.list.compactMap { clip($0, isPodcast: false) }
        return (json.slides.list.compactMap(\.text).compactMap { id in videos.first { $0.id == id } }, videos)
    }

    static func fetchEpisodes() async throws -> [Clip] {
        try await fetch(address("/api/podcasts")).episodes.list.compactMap { clip($0, isPodcast: true) }
    }

    private static func clip(_ json: JSON, isPodcast: Bool) -> Clip? {
        guard let id = json.id.text, let title = json.title.text, let published = json.published.asDate,
              let url = isPodcast ? json.url.asURL : URL(string: "https://www.youtube.com/watch?v=\(id)") else { return nil }
        let film = json.video
        return Clip(id: id, isPodcast: isPodcast, url: url, title: title, show: json.show.text ?? "", published: published, views: json.views.number, minutes: json.minutes.number,
                    image: isPodcast ? json.image.asURL : YouTube.still(id),
                    film: film.id.text.map { Clip.Film(site: film.site.text ?? "YouTube", id: $0, title: film.title.text, published: film.published.asDate, isOther: film.isOther.value as? Bool ?? false) })
    }
}

// Lists without a ranking start somewhere else every 20 minutes, by the clock, like on the site (see rotation.js).
enum Turn {
    static var now: Int { Int(Date.now.timeIntervalSince1970 / 1200) }

    static func rotate<Item>(_ list: [Item], _ turn: Int) -> [Item] {
        guard list.count > 1 else { return list }
        func divisor(_ a: Int, _ b: Int) -> Int { b == 0 ? a : divisor(b, a % b) }
        var step = min(3, list.count - 1)
        while divisor(step, list.count) > 1 { step += 1 }
        let start = turn * step % list.count
        return Array(list[start...] + list[..<start])
    }
}

// Which stories this phone has shown and opened, so Culture starts with what's new. Coming back within an hour is the
// same visit.
@MainActor
enum SeenStories {
    struct Visit { var at: Date; var urls: [String] }
    private static let kept = UserDefaults.standard

    // What earlier visits showed, or nothing on the first one.
    static func startVisit() -> Visit? {
        let at = kept.object(forKey: "storiesAt") as? Date ?? .distantPast
        if Date.now.timeIntervalSince(at) >= 3600 {
            kept.set(at, forKey: "storiesBeforeAt")
            kept.set(kept.stringArray(forKey: "stories") ?? [], forKey: "storiesBefore")
            kept.set(Date.now, forKey: "storiesAt")
        }
        guard let urls = kept.stringArray(forKey: "storiesBefore"), !urls.isEmpty, let before = kept.object(forKey: "storiesBeforeAt") as? Date else { return nil }
        return Visit(at: before, urls: urls)
    }

    static func show(_ stories: [Story]) {
        kept.set(Date.now, forKey: "storiesAt")
        add(stories.map(\.id), to: "stories")
    }
    static var opened: [String] { kept.stringArray(forKey: "openedStories") ?? [] }
    static func open(_ story: Story) { add([story.id], to: "openedStories") }

    // The videos the slideshow opened on before, the last one first, so each visit opens on another.
    static func opener(_ slides: [Clip]) -> Clip? {
        let before = kept.stringArray(forKey: "openers") ?? []
        let first = slides.first { !before.contains($0.id) } ?? slides.max { before.firstIndex(of: $0.id)! < before.firstIndex(of: $1.id)! }
        if let first { kept.set(Array(([first.id] + before.filter { $0 != first.id }).prefix(30)), forKey: "openers") }
        return first
    }

    private static func add(_ urls: [String], to key: String) {
        let before = kept.stringArray(forKey: key) ?? []
        kept.set(Array((urls + before.filter { !urls.contains($0) }).prefix(300)), forKey: key)
    }
}

// Culture's lists, ready before anyone opens the page.
@MainActor @Observable
final class Culture {
    private(set) var stories: [Story] = []
    private(set) var slides: [Clip] = []
    private(set) var videos: [Clip] = []
    private(set) var episodes: [Clip] = []
    private(set) var first: String? // The slide this visit opens on
    private(set) var before: SeenStories.Visit?
    private(set) var opened: Set<String> = []
    private(set) var set = 0 // Which of the sets of top stories
    private(set) var sets: [[Story]] = []
    private(set) var isLoading = false
    private(set) var hasLoaded = false
    @ObservationIgnored private var checked = Date.distantPast
    @ObservationIgnored private var hasStarted = false

    private static let top = 6, fewest = 4, leaders = 3

    var topStories: [Story] { sets.indices.contains(set) ? sets[set] : [] }
    private(set) var headlines: [Story] = []
    // In the order they're on the page, for swiping through
    var inOrder: [Story] { topStories + sets.enumerated().filter { $0.offset != set }.flatMap(\.element) + headlines }

    func isNew(_ story: Story) -> Bool {
        guard let before else { return false }
        return !before.urls.contains(story.id) && !opened.contains(story.id) && story.published > before.at.addingTimeInterval(-86400)
    }

    func load(isForced: Bool = false) async {
        guard !isLoading, isForced || Date.now.timeIntervalSince(checked) > 600 else { return }
        isLoading = true
        async let news = try? Site.fetchStories()
        async let clips = try? Site.fetchClips()
        async let podcasts = try? Site.fetchEpisodes()
        let (foundNews, foundClips, foundPodcasts) = await (news, clips, podcasts)
        let turn = Turn.now
        if let foundNews, !foundNews.isEmpty { await arrange(foundNews, turn) }
        if let foundClips {
            slides = foundClips.slides
            if first == nil || !slides.contains(where: { $0.id == first }) { first = SeenStories.opener(slides)?.id }
            videos = Turn.rotate(Array(foundClips.videos.prefix(5)), turn) + foundClips.videos.dropFirst(5) // The best stay in front
        }
        if let foundPodcasts { episodes = Turn.rotate(foundPodcasts, turn) }
        if foundNews != nil || foundClips != nil { checked = .now }
        hasLoaded = true
        isLoading = false
    }

    // Sets of six, each with one story per artist where possible. What's left over goes to the headlines, and those opened
    // before go last.
    private func arrange(_ found: [Story], _ turn: Int) async {
        let openedBefore = Set(SeenStories.opened)
        func openedLast(_ list: [Story]) -> [Story] { list.filter { !openedBefore.contains($0.id) } + list.filter { openedBefore.contains($0.id) } }
        // Without the ones whose picture doesn't load
        let working = await withTaskGroup(of: String?.self) { group in
            for story in found where story.image != nil && !story.isSerious { group.addTask { (await Pictures.load(story.image)).map { $0.size.width >= 50 } == true ? story.id : nil } }
            return await group.reduce(into: Set<String>()) { if let id = $1 { $0.insert(id) } }
        }
        var left = openedLast(found.filter { working.contains($0.id) })
        var sets: [[Story]] = []
        while !left.isEmpty {
            var next: [Story] = [], artists = Set<String>()
            while next.count < Self.top, !left.isEmpty {
                let story = left.remove(at: left.firstIndex { artists.isDisjoint(with: $0.about) } ?? 0)
                artists.formUnion(story.about)
                next.append(story)
            }
            if sets.isEmpty || next.count >= Self.fewest { sets.append(next) }
        }
        if let start = sets.first { sets[0] = Turn.rotate(Array(start.prefix(Self.leaders)), turn) + start.dropFirst(Self.leaders) }
        let used = Set(sets.joined().map(\.id))
        (self.sets, set, stories) = (sets, 0, found)
        headlines = openedLast(found.filter { !used.contains($0.id) })
    }

    // The page is on screen. Only what's on it counts as seen, so the other sets can still be new next time.
    func see() {
        if !hasStarted { (before, opened, hasStarted) = (SeenStories.startVisit(), Set(SeenStories.opened), true) }
        if !stories.isEmpty { SeenStories.show(topStories + headlines) }
    }
    func nextSet() {
        set = (set + 1) % max(1, sets.count)
        see()
    }
    func open(_ story: Story) {
        opened.insert(story.id)
        SeenStories.open(story)
    }
}
