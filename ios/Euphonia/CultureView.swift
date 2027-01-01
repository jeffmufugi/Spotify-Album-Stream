import SwiftUI

// What everyone's talking about, with the music to play right there, laid out like the site's Culture page (News.jsx).
struct CultureView: View {
    @State private var reading: Reading?
    @State private var turns = 0.0
    @State private var isOpen = false // The post or video behind the top story
    @State private var songs: [SongStory] = [] // One a day
    @State private var songsDay: Date?
    @State private var showsAll = false // Of the headlines
    @State private var lead: String? // The top story in the picture
    @State private var startedOn = 0 // Where a swipe began
    @State private var isSwiping = false
    private static let firstHeadlines = 5
    @Environment(AppModel.self) private var app

    private var culture: Culture { app.culture }

    var body: some View {
        ScrollViewReader { page in
            ScrollView {
                if !culture.stories.isEmpty || !culture.videos.isEmpty {
                    VStack(alignment: .leading, spacing: 40) {
                        if !culture.topStories.isEmpty { topStories.section("Stories").id("top") }
                        if !songs.isEmpty { SongStoryPart(stories: songs) { withAnimation { page.scrollTo("song", anchor: .top) } }.section("The song").id("song") }
                        WorthWatchPart(clips: culture.videos) { isYours($0.title) || app.library.followed.map(\.name).contains($0.show) }.section("Watch")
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
            let today = Calendar.current.startOfDay(for: .now)
            if songsDay != today, let found = try? await SongStory.fetch(), !found.isEmpty { songs = found; songsDay = today }
        }
    }

    private func read(_ story: Story) { reading = Reading(culture.inOrder.map(Reading.Item.story), first: story.id) }

    // Whether a title names someone they follow, written the same way, so "Future" isn't "the future".
    private func isYours(_ title: String) -> Bool {
        app.library.followed.contains { artist in
            guard let found = title.range(of: artist.name) else { return false }
            let before = title[..<found.lowerBound].last, after = title[found.upperBound...].first
            return before?.isLetter != true && before?.isNumber != true && after?.isLetter != true && after?.isNumber != true
        }
    }

    private func list(_ title: String, name: String, count: Int = 0, fresh: Int = 0, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 14) {
                Text(title.uppercased()).headline(32).accessibilityAddTraits(.isHeader)
                Spacer()
                if fresh > 0 { RainbowText("\(fresh) new") }
                if count > 0 { Text(String(format: "%02d", count)) }
            }
            .padding(.horizontal, 16).padding(.bottom, 12)
            Color.ink.frame(height: 1).padding(.horizontal, 16).padding(.bottom, 14).accessibilityHidden(true)
            content()
        }
        .section(name)
    }

    // A finger flicks through the top stories, picture and headline at once.
    private var flick: Swipe {
        let stories = culture.topStories, step: CGFloat = 56 // How far from one to the next
        return Swipe(isOn: !isOpen) {
            startedOn = stories.firstIndex { $0.id == lead } ?? 0
            isSwiping = true
        } onMove: { x in
            let steps = Int((abs(x) + step / 2) / step) * (x < 0 ? 1 : -1) // The first one comes sooner
            guard !stories.isEmpty else { return }
            let next = stories[(((startedOn + steps) % stories.count) + stories.count) % stories.count].id
            if lead != next { lead = next }
        } onEnd: { _, _ in
            Task { isSwiping = false } // Lifting the finger isn't a tap
        }
    }

    // One picture from edge to edge over its own story, which is larger than the rest.
    private var topStories: some View {
        let stories = culture.topStories
        let first = stories.first { $0.id == lead } ?? stories.first
        let inOrder = [first].compactMap { $0 } + stories.filter { $0.id != first?.id }
        return VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline) {
                Text("WHAT EVERYONE’S TALKING ABOUT").headline(32).accessibilityAddTraits(.isHeader)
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
                ForEach(Array(inOrder.enumerated()), id: \.element.id) { place, story in
                    if place == 0 {
                        SeenPicture(story: story, isResting: app.tab == .culture && reading == nil) { isOpen = $0 } photo: { Picture(url: story.image).aspectRatio(1, contentMode: .fit) }
                            .overlay(alignment: .bottomLeading) { if !isOpen { HearIt(story: story).padding(12) } }
                            .overlay(alignment: .bottom) {
                                if !isOpen { HStack(spacing: 3) { ForEach(stories) { ($0.id == story.id ? Color.ink : .white.opacity(0.5)).frame(height: 4) } }.accessibilityHidden(true) }
                            }
                    }
                    Button { if !isSwiping { read(story) } } label: {
                        VStack(alignment: .leading, spacing: 0) {
                            if place > 0 { Rule().padding(.horizontal, 16) }
                            VStack(alignment: .leading, spacing: 8) {
                                Text(story.title).font(.inter(place == 0 ? 29 : 20)).tracking(place == 0 ? -1.1 : -0.6)
                                Byline(story: story, isNew: culture.isNew(story), isYours: isYours(story.title))
                            }
                            .multilineTextAlignment(.leading)
                            .padding(.horizontal, 16).padding(.vertical, 18)
                        }
                        .frame(maxWidth: .infinity, minHeight: place == 0 ? 190 : nil, alignment: .topLeading) // So the rest hold still.contentShape(.rect)
                    }
                    .buttonStyle(Pressed())
                }
            }
            .contentShape(.rect).gesture(flick) // On all of them, as the picture itself changes under the finger
            .id(culture.set).transition(.opacity)
            .sensoryFeedback(.selection, trigger: lead)
            .onChange(of: culture.set) { lead = nil }
        }
    }

    private var headlines: some View {
        list("Also in the news", name: "Headlines", count: culture.headlines.count, fresh: culture.headlines.filter(culture.isNew).count) {
            VStack(spacing: 0) {
                ForEach(Array(culture.headlines.prefix(showsAll ? .max : Self.firstHeadlines).enumerated()), id: \.element.id) { place, story in
                    if place > 0 { Rule() }
                    Button { read(story) } label: {
                        HStack(alignment: .firstTextBaseline, spacing: 14) {
                            Text(String(format: "%02d", place + 1))
                            VStack(alignment: .leading, spacing: 7) {
                                Text(story.title).font(.inter(20)).tracking(-0.6)
                                Byline(story: story, isNew: culture.isNew(story), isYours: isYours(story.title))
                            }
                            .multilineTextAlignment(.leading)
                            Spacer(minLength: 0)
                            IconView(.arrow, size: 11, weight: 1.2)
                        }
                        .padding(.vertical, 16).contentShape(.rect)
                    }
                    .buttonStyle(Pressed())
                }
                if culture.headlines.count > Self.firstHeadlines {
                    Button(showsAll ? "show less" : "show all \(culture.headlines.count)") { withAnimation(.easeInOut(duration: 0.3)) { showsAll.toggle() } }
                        .padding(.vertical, 14).frame(maxWidth: .infinity, alignment: .leading).buttonStyle(Pressed())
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
    var isYours = false

    var body: some View {
        HStack(spacing: 0) {
            if isYours { Text("You follow · ") }
            if isNew { if story.isSerious { Text("NEW") } else { RainbowText("New") }; Text(" · ") }
            Text(story.site)
            Text(" · \(story.published.ago)").font(.mono(15, light: true)).foregroundStyle(.soft)
        }
        .font(.mono(15)).lineLimit(1)
        .accessibilityElement(children: .combine)
    }
}

// On the picture: plays the song or album the story is about, right there.
private struct HearIt: View {
    let story: Story
    @State private var music: StoryMusic?
    @Environment(Player.self) private var player

    var body: some View {
        let songs = music?.songs ?? [], isOn = songs.contains { player.isOn($0) }, isPlaying = isOn && player.isPlaying
        Group {
            if let music, !songs.isEmpty {
                Button { if isOn { player.isPlaying ? player.pause() : player.resume() } else { player.play(songs) } } label: {
                    HStack(spacing: 10) {
                        IconView(isPlaying ? .pause : .play, size: 13)
                        Text("\(music.name) \(Text(music.artist ?? "").font(.mono(16, light: true)))").lineLimit(1)
                    }
                    .foregroundStyle(.black).padding(.horizontal, 16).frame(height: 44).background(.white.opacity(0.9), in: .capsule).contentShape(.capsule)
                }
                .buttonStyle(Pressed()).accessibilityLabel("\(isPlaying ? "Pause" : "Play") \(music.name)").transition(.opacity)
            }
        }
        .task(id: story.id) {
            guard let found = await StoryMusic.find(story), !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.4)) { music = found }
        }
    }
}

struct PlayBadge: View {
    var size: CGFloat = 40
    var body: some View { IconView(.play, size: size * 0.34).offset(x: 1).foregroundStyle(.black).frame(width: size, height: size).background(.white.opacity(0.9), in: .circle).accessibilityHidden(true) }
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
