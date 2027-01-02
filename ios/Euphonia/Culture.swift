import Foundation

// What Culture shows: music news and videos, picked by the site's server.
struct Story: Identifiable, Hashable {
    struct Post: Hashable {
        var site: String; var url: URL; var by: String?; var text: String?
        var isVideo: Bool { url.path().contains("/reel/") }
        // The site's own small version of it, to show right here
        var embed: URL? { site == "Instagram" ? url.appending(path: "embed/") : URL(string: "https://platform.twitter.com/embed/Tweet.html?dnt=true&theme=light&id=\(url.lastPathComponent)") }
    }
    struct Page: Hashable { var site: String; var url: URL; var label: String? }
    // A podcast's, about the same artist or song
    struct Episode: Hashable {
        var title: String; var show: String; var minutes: Int?; var url: URL
        var player: URL { Clip.applePlayer(url) }
        init?(_ json: JSON) {
            guard let title = json.title.text, let show = json.show.text, let url = json.url.asURL else { return nil }
            (self.title, self.show, minutes, self.url) = (title, show, json.minutes.number, url)
        }
    }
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
    var episode: Episode?
    var clip: Clip? // When it's a new video rather than news

    // There's something to play or open right here, and a picture to slide past
    var isInteractive: Bool { (film != nil || post != nil) && !isSerious && image != nil }

    // A video among the stories
    init(_ clip: Clip) {
        self.init(id: clip.id, url: clip.url, title: clip.title, description: clip.views.map { $0 > 0 ? "\($0.full) views so far." : "" } ?? "", excerpt: [], site: clip.show, isSerious: false,
                  image: clip.image, published: clip.published, about: [], film: clip.film16x9, clip: clip)
    }
    init(id: String, url: URL, title: String, description: String, excerpt: [String], site: String, isSerious: Bool, image: URL?, photo: URL? = nil, published: Date, about: [String],
         film: Clip.Film? = nil, post: Post? = nil, page: Page? = nil, episode: Episode? = nil, clip: Clip? = nil) {
        (self.id, self.url, self.title, self.description, self.excerpt, self.site, self.isSerious) = (id, url, title, description, excerpt, site, isSerious)
        (self.image, self.photo, self.published, self.about) = (image ?? film?.still, photo, published, about)
        (self.film, self.post, self.page, self.episode, self.clip) = (film, post, page, episode, clip)
    }
}

// A video, or an episode of a podcast.
struct Clip: Identifiable, Hashable, Codable {
    struct Film: Hashable, Codable {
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
    static func applePlayer(_ url: URL) -> URL { URL(string: url.absoluteString.replacingOccurrences(of: "//podcasts.", with: "//embed.podcasts.") + (url.query() == nil ? "?" : "&") + "theme=light") ?? url }
    var byline: String {
        [show, published.ago, views.map { "\($0.short) views" }, minutes.map { "\($0) min" }, isPodcast && film?.isOther == false ? "on video" : nil].compactMap { $0 }.joined(separator: " · ")
    }
}

enum YouTube {
    static func still(_ id: String) -> URL { URL(string: "https://i.ytimg.com/vi/\(id)/hq720.jpg")! }
    static func small(_ id: String) -> URL { URL(string: "https://i.ytimg.com/vi/\(id)/mqdefault.jpg")! }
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
                page: media.page.url.asURL.map { Story.Page(site: media.page.site.text ?? "", url: $0, label: media.page.label.text) },
                episode: Story.Episode(json.episode)
            )
        }
    }

    // Complex sends its photos in any width.
    private static func sharper(_ image: String) -> URL? {
        URL(string: image.hasPrefix("https://images.complex.com/") ? image.replacing(#/\bw_1200\b/#, with: "w_1800") : image)
    }

    static func fetchClips() async throws -> [Clip] {
        try await fetch(address("/api/videos")).videos.list.compactMap { json in
            guard let id = json.id.text, let title = json.title.text, let published = json.published.asDate, let url = URL(string: "https://www.youtube.com/watch?v=\(id)") else { return nil }
            return Clip(id: id, isPodcast: false, url: url, title: title, show: json.show.text ?? "", published: published, views: json.views.number, image: YouTube.still(id))
        }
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

    private static func add(_ urls: [String], to key: String) {
        let before = kept.stringArray(forKey: key) ?? []
        kept.set(Array((urls + before.filter { !urls.contains($0) }).prefix(300)), forKey: key)
    }
}

// What Culture slides through, ready before anyone opens the page: news with a video or a post to open right there, and new videos.
@MainActor @Observable
final class Culture {
    private(set) var stories: [Story] = []
    private(set) var before: SeenStories.Visit?
    private(set) var opened: Set<String> = []
    private(set) var isLoading = false
    private(set) var hasLoaded = false
    @ObservationIgnored private var checked = Date.distantPast
    @ObservationIgnored private var hasStarted = false

    private static let leaders = 3

    func isNew(_ story: Story) -> Bool {
        guard let before else { return false }
        return !before.urls.contains(story.id) && !opened.contains(story.id) && story.published > before.at.addingTimeInterval(-86400)
    }

    func load(isForced: Bool = false) async {
        guard !isLoading, isForced || Date.now.timeIntervalSince(checked) > 600 else { return }
        isLoading = true
        async let news = try? Site.fetchStories()
        async let clips = try? Site.fetchClips()
        let (foundNews, foundClips) = await (news, clips)
        if foundNews != nil || foundClips != nil {
            await arrange((foundNews ?? []).filter(\.isInteractive), (foundClips ?? []).map(Story.init), Turn.now)
            checked = .now
        }
        hasLoaded = true
        isLoading = false
    }

    // News and videos take turns, and those opened before go last.
    private func arrange(_ news: [Story], _ clips: [Story], _ turn: Int) async {
        let films = Set(news.compactMap(\.film?.id)), clips = clips.filter { !films.contains($0.id) } // Not the same video twice
        // Without the ones whose picture doesn't load
        let working = await withTaskGroup(of: String?.self) { group in
            for story in news + clips { group.addTask { (await Pictures.load(story.image)).map { $0.size.width >= 50 } == true ? story.id : nil } }
            return await group.reduce(into: Set<String>()) { if let id = $1 { $0.insert(id) } }
        }
        let (first, second) = (news.filter { working.contains($0.id) }, clips.filter { working.contains($0.id) })
        guard !first.isEmpty || !second.isEmpty else { return }
        // The leading news takes turns at the start
        let led = Turn.rotate(Array(first.prefix(Self.leaders)), turn) + first.dropFirst(Self.leaders)
        let mixed = (0..<max(led.count, second.count)).flatMap { place in [led, second].compactMap { $0.indices.contains(place) ? $0[place] : nil } }
        let openedBefore = Set(SeenStories.opened)
        stories = mixed.filter { !openedBefore.contains($0.id) } + mixed.filter { openedBefore.contains($0.id) }
    }

    // The page is on screen.
    func visit() {
        if !hasStarted { (before, opened, hasStarted) = (SeenStories.startVisit(), Set(SeenStories.opened), true) }
    }
    // Only the ones they stop on count as seen, so the rest can still be new next time.
    func see(_ story: Story) {
        visit()
        SeenStories.show([story])
    }
    func open(_ story: Story) {
        opened.insert(story.id)
        SeenStories.open(story)
    }
}
