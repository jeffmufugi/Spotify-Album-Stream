import SwiftUI

// Songs and what was going on in someone's life when they were made. A new one leads each day, the same as on the site (songOfDay.js).
struct SongStory: Identifiable {
    var song: Song
    var cover: URL?
    var year: Int
    var theme: String
    var story: String
    var source: URL?
    var hear: Story.Episode? // A podcast's, all about this song
    var id: String { song.id }

    // Where in the list today's is, then the days before, all the way around.
    static func places(_ count: Int, now: Date = .now) -> [Int] {
        guard count > 0 else { return [] }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .current
        let first = calendar.date(from: DateComponents(year: 2026, month: 12, day: 31))!
        let day = calendar.dateComponents([.day], from: first, to: calendar.startOfDay(for: now)).day ?? 0
        return (0..<count).map { (((day - $0) % count) + count) % count }
    }

    // With their covers and previews, from one free lookup at Apple. The ones it doesn't have are left out.
    static func fetch() async throws -> [SongStory] {
        let all = try await Site.fetch(Site.address("/songstories.json")).list
        let picked = places(all.count).map { all[$0] }
        let results = try await AppleMusic.lookUp(picked.compactMap { $0.apple.text.flatMap(Int.init) }, "song", most: 1, sort: nil)
        return picked.compactMap { json in
            guard let id = json.apple.text, let name = json.name.text, let artist = json.artist.text, let theme = json.theme.text, let story = json.story.text,
                  let found = results.first(where: { $0.trackId.number.map(String.init) == id }), let preview = found.previewUrl.asURL, let art = found.artworkUrl100.text else { return nil }
            func image(_ size: Int) -> URL? { URL(string: art.replacingOccurrences(of: "100x100bb", with: "\(size)x\(size)bb")) }
            let song = Song(id: "apple-\(id)", name: name, artist: artist, image: image(300), preview: preview, apple: found.trackViewUrl.asURL, albumName: found.collectionName.text)
            return SongStory(song: song, cover: image(1000), year: json.year.number ?? 0, theme: theme, story: story, source: json.source.asURL, hear: Story.Episode(json.hear))
        }
    }
}

// To read while it plays. The slider goes through all of them, and so does a finger on the picture or the story. Once one of them plays,
// the music comes along, and when it ends the next story is up.
struct SongStoryPart: View {
    let stories: [SongStory]
    @State private var chosen: String?
    @State private var isHearing = false // The podcast
    @State private var isSwiping = false
    @Environment(Player.self) private var player

    var body: some View {
        let lead = stories.first { $0.id == chosen } ?? stories[0]
        let index = stories.firstIndex { $0.id == lead.id } ?? 0, ids = stories.map(\.id)
        let isOn = player.isOn(lead.song), isPlaying = isOn && player.isPlaying
        VStack(alignment: .leading, spacing: 0) {
            Text("WHY THIS SONG EXISTS").headline(32).accessibilityAddTraits(.isHeader).padding(.bottom, 14)
            VStack(spacing: 0) {
                // Small enough that the story and its buttons fit on the same screen
                Picture(url: lead.cover, first: lead.song.image).id(lead.id).frame(width: 284, height: 284).accessibilityHidden(true)
                    .onTapGesture { play(lead.song) }
                    .overlay(alignment: .bottomTrailing) {
                        Button { play(lead.song) } label: { GlassPlay(isPlaying: isPlaying, isTouched: true, hasRing: isOn) }.buttonStyle(.plain).padding(12).accessibilityLabel("\(isPlaying ? "Pause" : "Play") \(lead.song.name)")
                    }
            }
            .frame(maxWidth: .infinity)
            .modifier(Flick(ids: ids, current: lead.id, isSwiping: $isSwiping) { chosen = $0 })
            if stories.count > 1 {
                Ruler(values: Array(1...stories.count), value: index + 1, name: "Song", loops: true, label: { $0 == 1 ? "today’s song" : "\($0) of \(stories.count)" }) { if stories.indices.contains($0 - 1) { chosen = stories[$0 - 1].id } }
                    .id(stories.count).padding(.horizontal, -16).padding(.top, 10)
            }
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 12) {
                    VStack(alignment: .leading, spacing: 3) {
                        RainbowText(lead.theme)
                        Text(lead.song.name.uppercased()).headline(24).minimumScaleFactor(0.7)
                        Text("\(lead.song.artist) · \(String(lead.year))").font(.mono(15, light: true)).foregroundStyle(.soft)
                    }
                    .lineLimit(1)
                    Spacer(minLength: 0)
                    AddButton(song: lead.song, isIcon: true)
                }
                .padding(.top, 12)
                Text(lead.story).font(.inter(17)).tracking(-0.3).lineSpacing(4).fixedSize(horizontal: false, vertical: true)
                    .frame(minHeight: 140, alignment: .top).padding(.top, 12) // Most are about this tall, so the buttons hold still
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .modifier(Flick(ids: ids, current: lead.id, isFelt: false, isSwiping: $isSwiping) { chosen = $0 })
            // As wide as the words above, and the same size when there are two
            HStack(spacing: 8) {
                if lead.hear != nil {
                    Button {
                        if !isHearing { player.makeWay() }
                        isHearing.toggle()
                    } label: { PillLabel(isHearing ? "close" : "hear the story").frame(maxWidth: .infinity) }.buttonStyle(Pill())
                }
                if let source = lead.source { Button { Links.open(source) } label: { PillLabel("read more", .arrow).frame(maxWidth: .infinity) }.buttonStyle(Pill()) }
            }
            .padding(.top, 12).padding(.bottom, 14)
            if isHearing, let episode = lead.hear { Embed(url: episode.player).frame(height: 175).padding(.bottom, 14) }
        }
        .padding(.horizontal, 16)
        .onChange(of: lead.id) { isHearing = false }
        // The small covers first, so a quick slide shows every one, then the large ones next to this
        .task(id: stories.map(\.id)) { for story in stories where !Task.isCancelled { _ = await Pictures.load(story.song.image) } }
        .task(id: lead.id) {
            guard (try? await Task.sleep(for: .seconds(0.2))) != nil else { return }
            for step in [1, -1, 2] where !Task.isCancelled { _ = await Pictures.load(stories[(index + step + stories.count) % stories.count].cover) }
        }
        .task(id: lead.id) { await follow(lead) }
        .onChange(of: player.song?.id) {
            if !isSwiping, let next = stories.first(where: { player.isOn($0.song) }), next.id != lead.id { withAnimation(.easeInOut(duration: 0.5)) { chosen = next.id } }
        }
        .onChange(of: player.isPlaying) { if player.isPlaying { isHearing = false } } // Not two sounds at once
    }

    private func play(_ song: Song) { if !isSwiping { player.toggle(song, in: stories.map(\.song)) } } // Lifting the finger after a flick isn't a tap

    private func follow(_ lead: SongStory) async {
        guard player.isPlaying, !player.isOn(lead.song), stories.contains(where: { player.isOn($0.song) }) else { return }
        guard (try? await Task.sleep(for: .seconds(0.4))) != nil else { return } // Not for each one they slide past
        if player.isPlaying, !player.isOn(lead.song) { player.toggle(lead.song, in: stories.map(\.song)) }
    }
}
