import SwiftUI

// Music news, videos and podcasts, laid out like the site's Culture page (News.jsx).
struct CultureView: View {
    @State private var reading: Reading?
    @State private var turns = 0.0
    @Environment(AppModel.self) private var app

    private var culture: Culture { app.culture }

    var body: some View {
        ScrollViewReader { page in
            ScrollView {
                if !culture.stories.isEmpty || !culture.videos.isEmpty {
                    VStack(alignment: .leading, spacing: 40) {
                        if !culture.slides.isEmpty { Slides(slides: culture.slides, isReading: reading != nil) { watch($0) }.id("top") }
                        if !culture.topStories.isEmpty { topStories.section("Stories").id(culture.slides.isEmpty ? "top" : "stories") }
                        if !culture.videos.isEmpty {
                            list("Watch", count: culture.videos.count) { Shelf(items: culture.videos) { clip in ClipCard(clip: clip) { watch(clip) } } }
                        }
                        MusicVideos()
                        if !culture.episodes.isEmpty {
                            list("Listen", count: culture.episodes.count) {
                                Shelf(items: culture.episodes) { clip in ClipCard(clip: clip) { reading = Reading(culture.episodes.map(Reading.Item.clip), first: clip.id) } }
                            }
                        }
                        if !culture.headlines.isEmpty { headlines }
                        Button { Links.open(URL(string: "https://currentsapi.services/")!) } label: { Text("Powered by Currents News API").font(.mono(14, light: true)).foregroundStyle(.soft).padding(.vertical, 8) }
                            .buttonStyle(Pressed()).padding(.horizontal, 16)
                    }
                } else if culture.hasLoaded && !culture.isLoading {
                    Problem(text: "Couldn't load the news") { Task { await culture.load(isForced: true) } }.padding(.top, 60)
                } else {
                    Waiting().padding(.top, 40)
                }
            }
            .page()
            .refreshable { await culture.load(isForced: true); culture.see() }
            .onChange(of: app.tops[.culture]) { withAnimation { page.scrollTo("top", anchor: .top) } }
        }
        .toolbarVisibility(.hidden, for: .navigationBar)
        .sheet(item: $reading) { ReaderView(reading: $0) }
        .task(id: app.tab) {
            guard app.tab == .culture else { return }
            culture.see()
            await culture.load()
            if !Task.isCancelled { culture.see() }
        }
    }

    private func watch(_ clip: Clip) { reading = Reading(culture.videos.map(Reading.Item.clip), first: clip.id) }
    private func read(_ story: Story) { reading = Reading(culture.inOrder.map(Reading.Item.story), first: story.id) }

    private func list(_ title: String, count: Int = 0, fresh: Int = 0, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 14) {
                Text(title).font(.inter(30)).tracking(-1.2).accessibilityAddTraits(.isHeader)
                Spacer()
                if fresh > 0 { RainbowText("\(fresh) new") }
                if count > 0 { Text(String(format: "%02d", count)) }
            }
            .padding(.horizontal, 16).padding(.bottom, 12)
            Color.ink.frame(height: 1).padding(.horizontal, 16).padding(.bottom, 14).accessibilityHidden(true)
            content()
        }
        .section(title)
    }

    // One picture from edge to edge over its own story, which is larger than the rest.
    private var topStories: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline) {
                Text("Top stories").font(.inter(30)).tracking(-1.2).accessibilityAddTraits(.isHeader)
                Spacer()
                if culture.sets.count > 1 {
                    Button {
                        withAnimation(.easeOut(duration: 0.8)) { turns += 1 }
                        withAnimation(.easeInOut(duration: 0.5)) { culture.nextSet() }
                    } label: {
                        HStack(spacing: 9) {
                            Text("refresh")
                            IconView(.refresh, size: 14).rotationEffect(.degrees(turns * 360))
                            Text("\(culture.set + 1)/\(culture.sets.count)").font(.mono(16, light: true)).foregroundStyle(.soft)
                        }
                        .padding(.vertical, 10).contentShape(.rect)
                    }
                    .buttonStyle(Pressed())
                    .sensoryFeedback(.selection, trigger: culture.set)
                    .accessibilityLabel("Show other stories, set \(culture.set + 1) of \(culture.sets.count)")
                }
            }
            .padding(.horizontal, 16).padding(.bottom, 6)
            VStack(spacing: 0) {
                ForEach(Array(culture.topStories.enumerated()), id: \.element.id) { place, story in
                    Button { read(story) } label: {
                        VStack(alignment: .leading, spacing: 0) {
                            if place == 0 { Picture(url: story.image).aspectRatio(1, contentMode: .fit) } else { Rule().padding(.horizontal, 16) }
                            VStack(alignment: .leading, spacing: 8) {
                                Text(story.title).font(.inter(place == 0 ? 29 : 20)).tracking(place == 0 ? -1.1 : -0.6)
                                Byline(story: story, isNew: culture.isNew(story))
                            }
                            .multilineTextAlignment(.leading)
                            .padding(.horizontal, 16).padding(.vertical, 18)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect)
                    }
                    .buttonStyle(Pressed())
                }
            }
            .id(culture.set).transition(.opacity)
        }
    }

    private var headlines: some View {
        list("Headlines", count: culture.headlines.count, fresh: culture.headlines.filter(culture.isNew).count) {
            VStack(spacing: 0) {
                ForEach(Array(culture.headlines.enumerated()), id: \.element.id) { place, story in
                    if place > 0 { Rule() }
                    Button { read(story) } label: {
                        HStack(alignment: .firstTextBaseline, spacing: 14) {
                            Text(String(format: "%02d", place + 1))
                            VStack(alignment: .leading, spacing: 7) {
                                Text(story.title).font(.inter(20)).tracking(-0.6)
                                Byline(story: story, isNew: culture.isNew(story))
                            }
                            .multilineTextAlignment(.leading)
                            Spacer(minLength: 0)
                            IconView(.arrow, size: 11, weight: 1.2)
                        }
                        .padding(.vertical, 16).contentShape(.rect)
                    }
                    .buttonStyle(Pressed())
                }
            }
            .padding(.top, -14)
            .padding(.horizontal, 16)
        }
    }
}

struct Byline: View {
    let story: Story
    var isNew = false

    var body: some View {
        HStack(spacing: 0) {
            if isNew { if story.isSerious { Text("NEW") } else { RainbowText("New") }; Text(" · ") }
            Text(story.site)
            Text(" · \(story.published.ago)").font(.mono(15, light: true)).foregroundStyle(.soft)
        }
        .font(.mono(15)).lineLimit(1)
        .accessibilityElement(children: .combine)
    }
}

// The biggest videos right now, one at a time.
private struct Slides: View {
    let slides: [Clip]
    let isReading: Bool
    let play: (Clip) -> Void
    @State private var current: String?
    @State private var isHeld = false
    @State private var isSeen = true
    @State private var progress = 0.0
    @State private var colors: ArtColors?
    @Environment(AppModel.self) private var app
    @Environment(\.accessibilityReduceMotion) private var isStill

    private var index: Int { slides.firstIndex { $0.id == current ?? app.culture.first } ?? 0 }
    private var isWaiting: Bool { isHeld || isReading || !isSeen || isStill || app.player.isOpen || app.tab != .culture || app.routes[.culture]?.isEmpty == false }

    var body: some View {
        let clip = slides[index]
        VStack(alignment: .leading, spacing: 0) {
            pictures
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 10) { RainbowText("Big right now"); Text("\(index + 1)/\(slides.count)") }
                Text(clip.title.uppercased()).headline(clip.title.count > 60 ? 25 : 32).lineLimit(2).minimumScaleFactor(0.6).frame(height: 68, alignment: .topLeading).padding(.top, 8)
                Text(clip.byline).font(.mono(15, light: true)).foregroundStyle(.soft).lineLimit(1).padding(.top, 8)
                HStack(spacing: 8) {
                    Button { play(clip) } label: { PillLabel("watch the video", .play, isFirst: true) }.buttonStyle(Pill(isOn: true))
                    KeepButton(item: .clip(clip), isIcon: true)
                }
                .padding(.top, 16)
            }
            .padding(.horizontal, 16).padding(.top, 18)
            .animation(.easeOut(duration: 0.35), value: clip.id)
            next
        }
        .background(alignment: .top) { Glow(colors: colors).padding(.top, -70).animation(.easeInOut(duration: 1), value: colors) }
        .task(id: clip.id) { colors = await ArtColors.read(clip.image) ?? colors }
        .task(id: "\(clip.id)\(isWaiting)") { await advance() }
        .onScrollVisibilityChange(threshold: 0.25) { isSeen = $0 }
    }

    private var pictures: some View {
        ScrollView(.horizontal) {
            LazyHStack(spacing: 0) {
                ForEach(slides) { clip in
                    Button { play(clip) } label: { Picture(url: clip.image).aspectRatio(16 / 9, contentMode: .fit).overlay(alignment: .bottomLeading) { PlayBadge(size: 52).padding(16) } }
                        .buttonStyle(.plain).containerRelativeFrame(.horizontal).accessibilityLabel("Watch \(clip.title)")
                }
            }
            .scrollTargetLayout()
        }
        .scrollIndicators(.hidden)
        .contentMargins(.bottom, 0, for: .scrollContent)
        .scrollTargetBehavior(.paging)
        .scrollPosition(id: Binding(get: { current ?? app.culture.first }, set: { current = $0 }))
        .onScrollPhaseChange { _, phase in if phase == .interacting { isHeld = true } }
        .aspectRatio(16 / 9, contentMode: .fit)
        .background(Color(white: 0.867))
    }

    private func advance() async {
        withAnimation(.linear(duration: 0.2)) { progress = 0 }
        guard !isWaiting, slides.count > 1 else { return }
        try? await Task.sleep(for: .seconds(0.25))
        guard !Task.isCancelled else { return }
        withAnimation(.linear(duration: 10)) { progress = 1 }
        let next = slides[(index + 1) % slides.count]
        _ = await Pictures.load(next.image)
        try? await Task.sleep(for: .seconds(10))
        if !Task.isCancelled { withAnimation(.easeInOut(duration: 0.8)) { current = next.id } }
    }

    private var next: some View {
        let rest = Array(slides[(index + 1)...] + slides[..<index])
        return VStack(alignment: .leading, spacing: 0) {
            Rainbow.line.frame(height: 2).scaleEffect(x: progress, anchor: .leading).padding(.horizontal, 16)
            HStack {
                Text("UP NEXT:")
                Spacer()
                Button { isHeld.toggle() } label: { HStack(spacing: 7) { IconView(isHeld ? .play : .pause, size: 13); Text(isHeld ? "play" : "pause") }.padding(.vertical, 12).contentShape(.rect) }
                    .buttonStyle(Pressed()).accessibilityLabel(isHeld ? "Play the slideshow" : "Pause the slideshow")
            }
            .padding(.horizontal, 16)
            Shelf(items: rest) { clip in
                Button { isHeld = true; withAnimation(.easeInOut(duration: 0.6)) { current = clip.id } } label: {
                    VStack(alignment: .leading, spacing: 1) {
                        Picture(url: clip.image).frame(width: 150, height: 84).padding(.bottom, 6)
                        Text(clip.title).font(.mono(14))
                        Text(clip.show).font(.mono(14, light: true)).foregroundStyle(.soft)
                    }
                    .lineLimit(1).frame(width: 150, alignment: .leading)
                }
                .buttonStyle(Pressed())
            }
        }
        .padding(.top, 24)
    }
}

struct PlayBadge: View {
    var size: CGFloat = 40
    var body: some View { IconView(.play, size: size * 0.34).offset(x: 1).foregroundStyle(.black).frame(width: size, height: size).background(.white.opacity(0.9), in: .circle).accessibilityHidden(true) }
}

struct ClipCard: View {
    let clip: Clip
    let action: () -> Void
    private var width: CGFloat { clip.isPodcast ? 210 : 290 }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Button(action: action) {
                VStack(alignment: .leading, spacing: 8) {
                    Picture(url: clip.image).frame(width: width, height: clip.isPodcast ? width : width * 9 / 16)
                        .overlay(alignment: .bottomTrailing) { PlayBadge().padding(10) }.padding(.bottom, 4)
                    Text(clip.byline).font(.mono(14, light: true)).foregroundStyle(.soft).lineLimit(1)
                    Text(clip.title).font(.inter(19)).tracking(-0.6).lineLimit(3)
                }
                .multilineTextAlignment(.leading).contentShape(.rect)
            }
            .buttonStyle(Pressed())
            KeepButton(item: .clip(clip))
        }
        .frame(width: width, alignment: .leading)
    }
}

// Keeps a story, video or episode for later, in You.
struct KeepButton: View {
    let item: Reading.Item
    var isIcon = false
    var isPill = false
    @Environment(AppModel.self) private var app

    var body: some View {
        let isKept = app.library.isSaved(item)
        let button = Button { app.library.toggle(item) } label: {
            if isIcon { IconView(.bookmark, size: 14, isFilled: isKept).frame(height: 14) } else {
                PillLabel(isKept ? "saved" : "save", .bookmark, isFirst: true, isFilled: isKept).padding(.vertical, isPill ? 0 : 6).contentShape(.rect)
            }
        }
        Group { if isIcon || isPill { button.buttonStyle(Pill()) } else { button.buttonStyle(Pressed()) } }
            .sensoryFeedback(.success, trigger: isKept)
            .accessibilityLabel(isKept ? "Remove from saved" : "Save for later")
    }
}

// Music videos by genre, which open in Apple Music.
private struct MusicVideos: View {
    @State private var genres: [(name: String, videos: [Site.MusicVideo])] = []
    @State private var chosen = "All"

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            if let genre = genres.first(where: { $0.name == chosen }) ?? genres.first {
                Text("MUSIC VIDEOS:").padding(.horizontal, 16).accessibilityAddTraits(.isHeader)
                ChoicePills(choices: genres.map(\.name), choice: $chosen)
                Shelf(items: Turn.rotate(genre.videos, Turn.now)) { video in
                    Button { Links.open(video.url) } label: {
                        VStack(alignment: .leading, spacing: 1) {
                            Picture(url: video.image).frame(width: 250, height: 141).overlay(alignment: .bottomTrailing) { PlayBadge().padding(10) }.padding(.bottom, 7)
                            Text(video.name)
                            Text(video.artist).font(.mono(16, light: true)).foregroundStyle(.soft)
                        }
                        .lineLimit(1).frame(width: 250, alignment: .leading)
                    }
                    .buttonStyle(Pressed())
                }
                .id(genre.name)
            }
        }
        .task { if genres.isEmpty { genres = (try? await Site.fetchMusicVideos()) ?? [] } }
    }
}
