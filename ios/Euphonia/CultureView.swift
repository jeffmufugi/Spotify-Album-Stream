import SwiftUI

// What everyone's talking about, with the music to play right there, laid out like the site's Culture page (News.jsx).
struct CultureView: View {
    @State private var reading: Reading?
    @State private var turns = 0.0
    @State private var isOpen = false // The post or video behind the top story
    @State private var songs: [SongStory] = [] // One a day
    @State private var songsDay: Date?
    @State private var showsAll = false // Of the headlines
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
                        WatchPart(clips: culture.videos) { watch($0) }.section("Watch")
                        if !culture.episodes.isEmpty {
                            list("The stories behind the music", name: "Listen", count: culture.episodes.count) {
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
            let today = Calendar.current.startOfDay(for: .now)
            if songsDay != today, let found = try? await SongStory.fetch(), !found.isEmpty { songs = found; songsDay = today }
        }
    }

    private func watch(_ clip: Clip) { reading = Reading(culture.videos.map(Reading.Item.clip), first: clip.id) }
    private func read(_ story: Story) { reading = Reading(culture.inOrder.map(Reading.Item.story), first: story.id) }

    // Whether a headline names someone they follow, written the same way, so "Future" isn't "the future".
    private func isYours(_ story: Story) -> Bool {
        app.library.followed.contains { artist in
            guard let found = story.title.range(of: artist.name) else { return false }
            let before = story.title[..<found.lowerBound].last, after = story.title[found.upperBound...].first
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

    // One picture from edge to edge over its own story, which is larger than the rest.
    private var topStories: some View {
        VStack(alignment: .leading, spacing: 0) {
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
                ForEach(Array(culture.topStories.enumerated()), id: \.element.id) { place, story in
                    if place == 0 {
                        SeenPicture(story: story, isResting: app.tab == .culture && reading == nil) { isOpen = $0 } photo: { Picture(url: story.image).aspectRatio(1, contentMode: .fit) }
                            .overlay(alignment: .bottomLeading) { if !isOpen { HearIt(story: story).padding(12) } }
                    }
                    Button { read(story) } label: {
                        VStack(alignment: .leading, spacing: 0) {
                            if place > 0 { Rule().padding(.horizontal, 16) }
                            VStack(alignment: .leading, spacing: 8) {
                                Text(story.title).font(.inter(place == 0 ? 29 : 20)).tracking(place == 0 ? -1.1 : -0.6)
                                Byline(story: story, isNew: culture.isNew(story), isYours: isYours(story))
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
        list("Also in the news", name: "Headlines", count: culture.headlines.count, fresh: culture.headlines.filter(culture.isNew).count) {
            VStack(spacing: 0) {
                ForEach(Array(culture.headlines.prefix(showsAll ? .max : Self.firstHeadlines).enumerated()), id: \.element.id) { place, story in
                    if place > 0 { Rule() }
                    Button { read(story) } label: {
                        HStack(alignment: .firstTextBaseline, spacing: 14) {
                            Text(String(format: "%02d", place + 1))
                            VStack(alignment: .leading, spacing: 7) {
                                Text(story.title).font(.inter(20)).tracking(-0.6)
                                Byline(story: story, isNew: culture.isNew(story), isYours: isYours(story))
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

// Every video in one place: what just came out, then the charts by genre, which open in Apple Music.
private struct WatchPart: View {
    let clips: [Clip]
    let watch: (Clip) -> Void
    @State private var genres: [(name: String, videos: [Site.MusicVideo])] = []
    @State private var chosen = Self.latest
    private static let latest = "Just out"

    var body: some View {
        let genre = genres.first { $0.name == chosen }
        VStack(alignment: .leading, spacing: 14) {
            if !clips.isEmpty || !genres.isEmpty {
                Text("WATCH").headline(32).padding(.horizontal, 16).accessibilityAddTraits(.isHeader)
                ChoicePills(choices: (clips.isEmpty ? [] : [Self.latest]) + genres.map(\.name), choice: $chosen)
                if let genre = genre ?? (clips.isEmpty ? genres.first : nil) {
                    Shelf(items: Turn.rotate(genre.videos, Turn.now)) { video in
                        Button { Links.open(video.url) } label: { card(video.image, video.name, video.artist) }.buttonStyle(Pressed())
                    }
                    .id(genre.name)
                } else {
                    Shelf(items: clips) { clip in
                        Button { watch(clip) } label: { card(clip.image, clip.title, clip.views.map { "\($0.short) views" } ?? clip.show) }.buttonStyle(Pressed())
                    }
                }
            }
        }
        .task { if genres.isEmpty { genres = ((try? await Site.fetchMusicVideos()) ?? []).map { ($0.name == "All" ? "Top" : $0.name, $0.videos) } } }
    }

    private func card(_ image: URL?, _ name: String, _ note: String) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Picture(url: image).frame(width: 270, height: 152).overlay(alignment: .bottomTrailing) { PlayBadge().padding(10) }.padding(.bottom, 7)
            Text(name)
            Text(note).font(.mono(16, light: true)).foregroundStyle(.soft)
        }
        .lineLimit(1).frame(width: 270, alignment: .leading).contentShape(.rect)
    }
}
