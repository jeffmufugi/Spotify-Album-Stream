import SwiftUI

// What everyone's talking about, with the music to play right there, laid out like the site's Culture page (News.jsx).
struct CultureView: View {
    @State private var reading: Reading?
    @State private var isOpen = false // The post or video behind the top story
    @State private var songs: [SongStory] = [] // Today's first
    @State private var songsDay: Date?
    @State private var lead: String? // The story in the picture
    @State private var isSwiping = false
    @Environment(AppModel.self) private var app

    private var culture: Culture { app.culture }

    var body: some View {
        ScrollViewReader { page in
            ScrollView {
                if !culture.stories.isEmpty || !songs.isEmpty {
                    VStack(alignment: .leading, spacing: 40) {
                        if !culture.stories.isEmpty { topStories.section("Stories").id("top") }
                        if !songs.isEmpty { SongStoryPart(stories: songs).section("Songs") }
                        Button { Links.open(URL(string: "https://currentsapi.services/")!) } label: { Text("Powered by Currents News API").font(.mono(14, light: true)).foregroundStyle(.soft).padding(.vertical, 8) }
                            .buttonStyle(Pressed()).padding(.horizontal, 16)
                        PageEnd()
                    }
                } else if culture.hasLoaded && !culture.isLoading {
                    Problem(text: "Couldn't load the news") { Task { await culture.load(isForced: true) } }.padding(.top, 60)
                } else {
                    Waiting().padding(.top, 40)
                }
            }
            .page()
            .refreshable { await culture.load(isForced: true) }
            .onChange(of: app.tops[.culture]) { withAnimation { page.scrollTo("top", anchor: .top) } }
        }
        .toolbarVisibility(.hidden, for: .navigationBar)
        .sheet(item: $reading) { ReaderView(reading: $0) }
        .task(id: app.tab) {
            guard app.tab == .culture else { return }
            culture.visit()
            await culture.load()
            let today = Calendar.current.startOfDay(for: .now)
            if songsDay != today, let found = try? await SongStory.fetch(), !found.isEmpty { songs = found; songsDay = today }
        }
    }

    private func read(_ story: Story) { reading = Reading(culture.stories, first: story.id) }

    private func isYours(_ story: Story) -> Bool { isYours(story.title) || story.clip.map { clip in app.library.followed.contains { $0.name == clip.show } } == true }

    // Whether a title names someone they follow, written the same way, so "Future" isn't "the future".
    private func isYours(_ title: String) -> Bool {
        app.library.followed.contains { artist in
            guard let found = title.range(of: artist.name) else { return false }
            let before = title[..<found.lowerBound].last, after = title[found.upperBound...].first
            return before?.isLetter != true && before?.isNumber != true && after?.isLetter != true && after?.isNumber != true
        }
    }

    // One picture from edge to edge, the slider through every story, and then its own, large. The video or post opens in the picture's place.
    private var topStories: some View {
        let all = culture.stories, ids = all.map(\.id), index = all.firstIndex { $0.id == lead } ?? 0, story = all[index]
        return VStack(alignment: .leading, spacing: 0) {
            Text("WHAT EVERYONE’S TALKING ABOUT").headline(32).accessibilityAddTraits(.isHeader).padding(.horizontal, 16).padding(.bottom, 14)
            // The flick is on what's around the picture, as the picture itself changes under the finger
            VStack(spacing: 0) {
                SeenPicture(story: story, isResting: app.tab == .culture && reading == nil) { isOpen = $0 } photo: { Picture(url: story.image).aspectRatio(1, contentMode: .fit) }
                    .overlay(alignment: .bottomLeading) { if !isOpen { HearIt(story: story).padding(12) } }
                    .id(story.id)
            }
            .modifier(Flick(ids: ids, current: story.id, isOn: !isOpen, isSwiping: $isSwiping) { lead = $0 })
            if all.count > 1 {
                Ruler(values: Array(1...all.count), value: index + 1, name: "Story", loops: true, label: { "\($0) of \(all.count)" }) { if all.indices.contains($0 - 1) { lead = all[$0 - 1].id } }
                    .id(all.count).padding(.top, 12)
            }
            Button { if !isSwiping { read(story) } } label: {
                VStack(alignment: .leading, spacing: 8) {
                    Text(story.title).font(.inter(29)).tracking(-1.1)
                    Byline(story: story, isNew: culture.isNew(story), isYours: isYours(story))
                }
                .multilineTextAlignment(.leading)
                .padding(.horizontal, 16).padding(.top, 14)
                .frame(maxWidth: .infinity, minHeight: 190, alignment: .topLeading).contentShape(.rect) // So the next part holds still
            }
            .buttonStyle(Pressed())
            .modifier(Flick(ids: ids, current: story.id, isOn: !isOpen, isFelt: false, isSwiping: $isSwiping) { lead = $0 })
        }
        .onChange(of: story.id) { isOpen = false }
        .onChange(of: ids) { lead = nil }
        .task(id: "\(story.id)\(app.tab == .culture)") {
            guard app.tab == .culture, (try? await Task.sleep(for: .seconds(0.6))) != nil else { return } // Not each one they slide past
            culture.see(story)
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
                    .foregroundStyle(.white).padding(.horizontal, 16).frame(height: 44).modifier(OnPicture(shape: Capsule(), isTouched: true)).contentShape(.capsule)
                }
                .buttonStyle(Pressed()).accessibilityLabel("\(isPlaying ? "Pause" : "Play") \(music.name)").transition(.opacity)
            }
        }
        .task(id: story.id) {
            guard (try? await Task.sleep(for: .seconds(0.25))) != nil, let found = await StoryMusic.find(story), !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.4)) { music = found }
        }
    }
}

struct PlayBadge: View {
    var size: CGFloat = 40
    var body: some View { GlassPlay(isPlaying: false, size: size) }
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
