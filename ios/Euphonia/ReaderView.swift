import SwiftUI
import WebKit

// Stories, videos or episodes to swipe through, opened from Culture.
struct Reading: Identifiable {
    enum Item: Identifiable, Hashable {
        case story(Story), clip(Clip)
        var id: String { switch self { case .story(let story): story.id; case .clip(let clip): clip.id } }
        var title: String { switch self { case .story(let story): story.title; case .clip(let clip): clip.title } }
        var link: URL { switch self { case .story(let story): story.url; case .clip(let clip): clip.url } }
    }
    let id = UUID()
    let items: [Item]
    let first: String
    init(_ items: [Item], first: String) { (self.items, self.first) = (items, first) }
}

struct ReaderView: View {
    let reading: Reading
    @State private var current: String?
    @State private var resting: String // Where it last came to a stop. Only that one plays
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    init(reading: Reading) {
        self.reading = reading
        _current = State(initialValue: reading.first)
        _resting = State(initialValue: reading.first)
    }

    private var index: Int { reading.items.firstIndex { $0.id == current } ?? 0 }

    var body: some View {
        VStack(spacing: 0) {
            bar
            ScrollView(.horizontal) {
                LazyHStack(spacing: 0) {
                    ForEach(reading.items) { item in
                        ScrollView {
                            switch item {
                            case .story(let story): StoryPage(story: story, isResting: resting == item.id, next: item.id == reading.items.last?.id ? nil : { turn(1) })
                            case .clip(let clip): ClipPage(clip: clip, isResting: resting == item.id, others: others(after: item)) { show($0) }
                            }
                        }
                        .scrollIndicators(.hidden)
                        .containerRelativeFrame(.horizontal)
                    }
                }
                .scrollTargetLayout()
            }
            .scrollIndicators(.hidden)
            .scrollTargetBehavior(.paging)
            .scrollPosition(id: $current)
            .onScrollPhaseChange { _, phase in if phase == .idle, let current { resting = current } }
        }
        .font(.mono(16)).foregroundStyle(.ink).background(Color.paper)
        .presentationBackground(Color.paper).presentationCornerRadius(0).presentationDragIndicator(.hidden)
        .onChange(of: resting, initial: true) {
            if case .story(let story) = reading.items.first(where: { $0.id == resting }) { app.culture.open(story) } else { app.player.makeWay() }
        }
    }

    private var bar: some View {
        HStack(spacing: 4) {
            arrow(.back, "Previous", step: -1)
            Text("\(index + 1)/\(reading.items.count)").monospacedDigit().accessibilityLabel("\(index + 1) of \(reading.items.count)")
            arrow(.next, "Next", step: 1)
            Spacer()
            ShareLink(item: reading.items[index].link) { IconView(.share, size: 17).frame(width: 44, height: 44).contentShape(.rect) }.accessibilityLabel("Share")
            Button { dismiss() } label: { IconView(.close, size: 18).frame(width: 44, height: 44).contentShape(.rect) }.accessibilityLabel("Close")
        }
        .buttonStyle(Pressed())
        .padding(.horizontal, 6).padding(.vertical, 6)
        .overlay(alignment: .bottom) { Rule() }
    }

    // Players keep swipes to themselves, so there are arrows too.
    private func arrow(_ icon: Icon, _ label: String, step: Int) -> some View {
        let isOff = !reading.items.indices.contains(index + step)
        return Button { turn(step) } label: { IconView(step < 0 ? .left : .right, size: 16).frame(width: 44, height: 44).contentShape(.rect) }
            .disabled(isOff).opacity(isOff ? 0.25 : 1).accessibilityLabel(label)
    }

    private func turn(_ step: Int) { if reading.items.indices.contains(index + step) { show(reading.items[index + step].id) } }
    private func show(_ id: String) { withAnimation(.easeInOut(duration: 0.4)) { current = id } }

    private func others(after item: Reading.Item) -> [Clip] {
        let place = reading.items.firstIndex(of: item) ?? 0
        return (reading.items[(place + 1)...] + reading.items[..<place]).prefix(6).compactMap { if case .clip(let clip) = $0 { clip } else { nil } }
    }
}

// MARK: Videos and podcasts

private struct ClipPage: View {
    let clip: Clip
    let isResting: Bool
    let others: [Clip]
    let show: (String) -> Void
    @State private var isWatching = true // A podcast that's also on video can be either

    private var film: Clip.Film? { clip.isPodcast ? (isWatching ? clip.film : nil) : clip.film16x9 }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let film {
                Screen(url: film.player, still: film.still ?? clip.image, isOn: isResting)
            } else {
                Picture(url: clip.image).aspectRatio(1, contentMode: .fit)
                Group { if isResting { Embed(url: clip.listen) } else { Color.clear } }.frame(height: 175).padding(.top, 12).padding(.horizontal, 16)
            }
            VStack(alignment: .leading, spacing: 10) {
                Text(film?.isOther == true ? [clip.show, film?.published?.ago].compactMap { $0 }.joined(separator: " · ") : clip.byline).font(.mono(15, light: true)).foregroundStyle(.soft)
                Text(((film?.isOther == true ? film?.title : nil) ?? clip.title).uppercased()).headline(clip.title.count > 60 ? 26 : 32)
                if clip.isPodcast, let other = clip.film { change(other) }
                Flow {
                    KeepButton(item: .clip(clip), isPill: true)
                    Button { Links.open(clip.url) } label: { PillLabel(clip.isPodcast ? "apple podcasts" : "youtube", .arrow) }.buttonStyle(Pill())
                }
                .padding(.top, 8)
            }
            .padding(.horizontal, 16).padding(.vertical, 20)
            Rule().padding(.horizontal, 16)
            Text("UP NEXT:").padding(16)
            ForEach(others) { other in
                Button { show(other.id) } label: {
                    HStack(spacing: 12) {
                        Picture(url: other.image).frame(width: other.isPodcast ? 60 : 107, height: 60)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(other.title).lineLimit(2)
                            Text(other.show).font(.mono(15, light: true)).foregroundStyle(.soft).lineLimit(1)
                        }
                        .multilineTextAlignment(.leading)
                        Spacer(minLength: 0)
                    }
                    .padding(.vertical, 6).padding(.horizontal, 16).contentShape(.rect)
                }
                .buttonStyle(Pressed())
            }
        }
        .padding(.bottom, 40)
        .onAppear { isWatching = clip.film?.isOther == false }
    }

    private func change(_ film: Clip.Film) -> some View {
        SourceRow(title: isWatching ? (film.isOther ? clip.title : "Just listen") : film.title ?? "\(clip.show) on video",
                  note: isWatching ? (film.isOther ? "Back to the audio" : "Without the video") : "\(film.isOther ? "Newest video episode" : "Full episode on video") · \(film.site)",
                  end: isWatching ? "listen" : "watch") { withAnimation { isWatching.toggle() } }
    }
}

// A video's still until its player is there.
struct Screen: View {
    let url: URL
    let still: URL?
    let isOn: Bool

    var body: some View {
        Color.black.aspectRatio(16 / 9, contentMode: .fit)
            .overlay { Picture(url: still) }
            .overlay { if isOn { Embed(url: url) } }
            .clipped()
    }
}

// YouTube's, Spotify's or Apple's own player. It's on a small page from the site's address, as YouTube asks who's showing it.
struct Embed: UIViewRepresentable {
    let url: URL
    var post: Story.Post? // Can be scrolled, and links to the original when the site won't show it here

    func makeUIView(context: Context) -> WKWebView {
        let setup = WKWebViewConfiguration()
        setup.allowsInlineMediaPlayback = true
        setup.mediaTypesRequiringUserActionForPlayback = []
        let view = WKWebView(frame: .zero, configuration: setup)
        view.isOpaque = false
        view.backgroundColor = .clear
        view.scrollView.isScrollEnabled = post != nil
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.navigationDelegate = context.coordinator
        view.uiDelegate = context.coordinator
        let source = url.absoluteString.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "\"", with: "&quot;")
        view.loadHTMLString("""
        <meta name="viewport" content="width=device-width, initial-scale=1"><style>html, body { margin: 0; height: 100%; } iframe { display: block; border: 0; width: 100%; height: 100%; }</style>
        <iframe src="\(source)" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
        \(post.map(Self.fallback) ?? "")
        """, baseURL: Site.home)
        return view
    }

    // Some people don't let their posts show elsewhere. Instagram's player only says "MOUNTED" when it can.
    private static func fallback(_ post: Story.Post) -> String {
        guard post.site == "Instagram" else { return "" }
        return """
        <script>
          let isShown = false;
          addEventListener('message', ({ data }) => { if (String(data).includes('"MOUNTED"')) isShown = true; });
          const check = () => {
            if (!isShown) document.body.innerHTML = '<a href="\(post.url.absoluteString)" style="display: grid; place-items: center; height: 100%; font: 17px -apple-system; color: #262626">See it on Instagram</a>';
          };
          document.querySelector('iframe').addEventListener('load', () => setTimeout(check, 4000), { once: true });
          setTimeout(check, 12000); // Never stays blank
        </script>
        """
    }

    func updateUIView(_ view: WKWebView, context: Context) {}
    static func dismantleUIView(_ view: WKWebView, coordinator: Outside) { view.loadHTMLString("", baseURL: nil) } // So it goes quiet at once
    func makeCoordinator() -> Outside { Outside() }

    // Links in the player open outside it.
    final class Outside: NSObject, WKNavigationDelegate, WKUIDelegate {
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
            guard action.navigationType == .linkActivated, action.targetFrame?.isMainFrame != false, let url = action.request.url else { return decisionHandler(.allow) }
            decisionHandler(.cancel)
            Links.open(url)
        }
        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = action.request.url { Links.open(url) }
            return nil
        }
    }
}

// MARK: Stories

// A story's picture. When there's a post or video behind it, it says so, and a tap opens that in its place.
struct SeenPicture<Photo: View>: View {
    let story: Story
    var isResting = true
    var onOpen: (Bool) -> Void = { _ in }
    @ViewBuilder let photo: Photo
    @State private var isOpen = false
    @Environment(Player.self) private var player

    private var label: String? {
        if story.film != nil { return "Watch the video" }
        return story.post.map { $0.site == "Instagram" ? "\($0.isVideo ? "Watch" : "See") the Instagram post" : "See the post on \($0.site)" }
    }

    var body: some View {
        Group {
            if isOpen {
                VStack(spacing: 0) {
                    if let film = story.film { Screen(url: film.player, still: film.still, isOn: true) } else if let post = story.post, let url = post.embed {
                        Embed(url: url, post: post).frame(height: 600).background(.white)
                    }
                    Button { isOpen = false } label: { Text("back to the picture").padding(.horizontal, 16).padding(.vertical, 14).frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect) }
                        .buttonStyle(Pressed())
                }
            } else if let label {
                Button { player.makeWay(); isOpen = true } label: {
                    photo.overlay(alignment: .topLeading) {
                        HStack(spacing: 10) {
                            if story.film != nil || story.post?.isVideo == true { IconView(.play, size: 13) }
                            Text(label).lineLimit(1)
                        }
                        .foregroundStyle(.black).padding(.horizontal, 16).frame(height: 44).background(.white.opacity(0.9), in: .capsule).padding(12)
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(Pressed()).accessibilityLabel(label)
            } else { photo }
        }
        .onChange(of: isOpen) { onOpen(isOpen) }
        .onChange(of: isResting) { if !isResting { isOpen = false } }
        .onChange(of: player.isPlaying) { if player.isPlaying { isOpen = false } } // Not two sounds at once
    }
}

// A story's picture and summary. The publications don't allow their articles inside other apps, so the full one is a link.
private struct StoryPage: View {
    let story: Story
    let isResting: Bool
    let next: (() -> Void)?
    @State private var isWatching = false
    @State private var music: StoryMusic?
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            stage
            VStack(alignment: .leading, spacing: 16) {
                Byline(story: story)
                Text(story.title).font(.inter(30)).tracking(-1.1)
                // Some descriptions are only the start of the excerpt.
                if !story.description.isEmpty, story.excerpt.first?.hasPrefix(story.description.prefix(40)) != true { Text(story.description).lineSpacing(4) }
                if !story.excerpt.isEmpty {
                    VStack(alignment: .leading, spacing: 12) { ForEach(story.excerpt, id: \.self) { Text($0).lineSpacing(4) } }
                        .padding(.leading, 16).overlay(alignment: .leading) { Color.ink.frame(width: 1) }
                }
                source
                if let episode = story.episode { EpisodeRow(episode: episode, isResting: isResting) }
                if let music { row(music).transition(.opacity) }
                Flow {
                    Button { Links.open(story.url) } label: { PillLabel("read on \(story.site)", .arrow) }.buttonStyle(Pill(isOn: true))
                    KeepButton(item: .story(story), isPill: true)
                    if let next { Button("next story", action: next).buttonStyle(Pill()) }
                }
                .padding(.top, 4)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 16).padding(.top, 20).padding(.bottom, 40)
        }
        .onChange(of: isResting) { if !isResting { isWatching = false } }
        .onChange(of: player.isPlaying) { if player.isPlaying { isWatching = false } } // Not two sounds at once
        .task(id: isResting) {
            guard isResting, music == nil, let found = await StoryMusic.find(story), !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.4)) { music = found }
        }
    }

    @ViewBuilder private var stage: some View {
        if let film = story.film {
            if isWatching { Screen(url: film.player, still: film.still, isOn: true) } else {
                Button { player.makeWay(); isWatching = true } label: {
                    Picture(url: film.still).aspectRatio(16 / 9, contentMode: .fit)
                        .overlay { LinearGradient(stops: [.init(color: .clear, location: 0.45), .init(color: .black.opacity(0.65), location: 1)], startPoint: .top, endPoint: .bottom) }
                        .overlay(alignment: .bottomLeading) {
                            HStack(spacing: 12) { PlayBadge(size: 44); Text(film.title ?? "Watch").lineLimit(2).multilineTextAlignment(.leading).foregroundStyle(.white) }.padding(14)
                        }
                }
                .buttonStyle(Pressed()).accessibilityLabel("Play \(film.title ?? "the video")")
            }
        } else if let image = story.image ?? story.photo {
            SeenPicture(story: story, isResting: isResting) { Picture(url: image).aspectRatio(image.host() == "i.scdn.co" ? 1 : 1.5, contentMode: .fit) }
        }
    }

    // The page it's about, such as a casting call, or else the post.
    @ViewBuilder private var source: some View {
        if let page = story.page, page.label != nil || story.post == nil {
            SourceRow(title: page.label ?? "See it for yourself", note: page.site) { Links.open(page.url) }
        } else if let post = story.post {
            SourceRow(title: post.text.map { "“\($0)”" } ?? "See the post", note: post.by.map { "\($0) on \(post.site)" } ?? "On \(post.site)") { Links.open(post.url) }
        }
    }

    // The song or album the headline is about.
    private func row(_ music: StoryMusic) -> some View {
        let isOn = music.songs.contains { player.isOn($0) }
        return HStack(spacing: 12) {
            Button { if isOn { player.isPlaying ? player.pause() : player.resume() } else { player.play(music.songs) } } label: {
                Picture(url: music.image).frame(width: 56, height: 56).overlay { if !music.songs.isEmpty { IconView(isOn && player.isPlaying ? .pause : .play, size: 13).foregroundStyle(.black).frame(width: 30, height: 30).background(.white.opacity(0.9), in: .circle) } }
            }
            .disabled(music.songs.isEmpty).accessibilityLabel("\(isOn && player.isPlaying ? "Pause" : "Play") \(music.name)")
            VStack(alignment: .leading, spacing: 2) {
                Text(music.name).lineLimit(1)
                Text(music.kind + (music.artist.map { " · \($0)" } ?? "")).font(.mono(15, light: true)).foregroundStyle(.soft).lineLimit(1)
            }
            Spacer(minLength: 0)
            Button { dismiss(); app.show(music.route) } label: { HStack(spacing: 8) { Text("open"); IconView(.arrow, size: 10, weight: 1.2) }.padding(.vertical, 12).contentShape(.rect) }
        }
        .buttonStyle(Pressed())
        .padding(.vertical, 10)
        .overlay(alignment: .top) { Rule() }.overlay(alignment: .bottom) { Rule() }
    }
}

// An episode about the same artist, to hear right there. It closes when a song starts.
private struct EpisodeRow: View {
    let episode: Story.Episode
    let isResting: Bool
    @State private var isOpen = false
    @Environment(Player.self) private var player

    var body: some View {
        VStack(spacing: 10) {
            SourceRow(title: episode.title, note: [episode.show, episode.minutes.map { "\($0) min" }].compactMap { $0 }.joined(separator: " · "), end: isOpen ? "close" : "listen") {
                if !isOpen { player.makeWay() }
                isOpen.toggle()
            }
            if isOpen { Embed(url: episode.player).frame(height: 175) }
        }
        .onChange(of: isResting) { if !isResting { isOpen = false } }
        .onChange(of: player.isPlaying) { if player.isPlaying { isOpen = false } }
    }
}

private struct SourceRow: View {
    let title: String
    let note: String
    var end: String?
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(title).lineLimit(3)
                    Text(note).font(.mono(15, light: true)).foregroundStyle(.soft).lineLimit(1)
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                if let end { Text(end) } else { IconView(.arrow, size: 11, weight: 1.2) }
            }
            .padding(14).overlay { Rectangle().strokeBorder(Color.rule, lineWidth: 1) }.contentShape(.rect)
        }
        .buttonStyle(Pressed())
    }
}
