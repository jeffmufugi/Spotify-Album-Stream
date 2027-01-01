import SwiftUI

// One song a day and what was going on in someone's life when it was made, the same one as on the site (songOfDay.js).
struct SongStory: Identifiable {
    var song: Song
    var cover: URL?
    var year: Int
    var theme: String
    var story: String
    var source: URL?
    var hear: Story.Episode? // A podcast's, all about this song
    var id: String { song.id }

    private static let shown = 5 // Today's and the days before

    // Where in the list today's is, then the ones from the days before.
    static func places(_ count: Int, now: Date = .now) -> [Int] {
        guard count > 0 else { return [] }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .current
        let first = calendar.date(from: DateComponents(year: 2026, month: 12, day: 31))!
        let day = calendar.dateComponents([.day], from: first, to: calendar.startOfDay(for: now)).day ?? 0
        return (0..<min(shown, count)).map { (((day - $0) % count) + count) % count }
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

// To read while it plays. The days before are below, and open in its place. A finger flicks through them.
struct SongStoryPart: View {
    let stories: [SongStory]
    let show: () -> Void // Goes back up to the story
    @State private var chosen: String?
    @State private var isHearing = false // The podcast
    @State private var isSwiping = false
    @Environment(Player.self) private var player

    var body: some View {
        let lead = stories.first { $0.id == chosen } ?? stories[0]
        let isOn = player.isOn(lead.song), isPlaying = isOn && player.isPlaying
        VStack(alignment: .leading, spacing: 0) {
            Text("WHY THIS SONG EXISTS").headline(32).accessibilityAddTraits(.isHeader).padding(.bottom, 14)
            VStack(alignment: .leading, spacing: 0) {
                Picture(url: lead.cover).id(lead.id).aspectRatio(1, contentMode: .fit).accessibilityHidden(true)
                    .overlay(alignment: .bottom) { Place(count: stories.count, index: stories.firstIndex { $0.id == lead.id } ?? 0) }
                RainbowText(lead.theme).padding(.top, 16)
                Text(lead.song.name.uppercased()).headline(24).padding(.top, 4)
                Text("\(lead.song.artist) · \(String(lead.year))").font(.mono(16, light: true)).foregroundStyle(.soft).padding(.top, 3)
                // As tall as the longest one, so the rest holds still
                ZStack(alignment: .topLeading) { ForEach(stories) { words($0.story).opacity($0.id == lead.id ? 1 : 0).accessibilityHidden($0.id != lead.id) } }.padding(.top, 14)
            }
            .modifier(Flick(ids: stories.map(\.id), current: lead.id, isSwiping: $isSwiping) { chosen = $0 })
            Flow {
                Button { if isSwiping { return }; if isOn { player.isPlaying ? player.pause() : player.resume() } else { player.play([lead.song]) } } label: { PillLabel(isPlaying ? "pause" : "play it", isPlaying ? .pause : .play, isFirst: true) }.buttonStyle(Pill(isOn: true))
                if let source = lead.source { Button { Links.open(source) } label: { PillLabel("read more", .arrow) }.buttonStyle(Pill()) }
                if lead.hear != nil {
                    Button(isHearing ? "close" : "hear the full story") {
                        if !isHearing { player.makeWay() }
                        isHearing.toggle()
                    }
                    .buttonStyle(Pill())
                }
            }
            .padding(.top, 16).padding(.bottom, 14)
            if isHearing, let episode = lead.hear { Embed(url: episode.player).frame(height: 175).padding(.bottom, 14) }
            ForEach(Array(stories.enumerated()), id: \.element.id) { days, story in
                if story.id != lead.id {
                    Rule()
                    Button {
                        withAnimation(.easeInOut(duration: 0.4)) { chosen = story.id }
                        show()
                    } label: { row(story, days) }.buttonStyle(Pressed())
                }
            }
        }
        .padding(.horizontal, 16)
        .onChange(of: lead.id) { isHearing = false }
        .task(id: stories.map(\.id)) { for story in stories { _ = await Pictures.load(story.cover) } } // So a flick is a clean cut
        .onChange(of: player.isPlaying) { if player.isPlaying { isHearing = false } } // Not two sounds at once
    }

    private func words(_ story: String) -> some View { Text(story).font(.inter(18)).tracking(-0.3).lineSpacing(5).fixedSize(horizontal: false, vertical: true) }

    private func row(_ story: SongStory, _ days: Int) -> some View {
        HStack(spacing: 12) {
            Picture(url: story.song.image).frame(width: 60, height: 60)
            VStack(alignment: .leading, spacing: 2) {
                Text(story.theme).font(.inter(18)).tracking(-0.5)
                Text(story.song.name).lineLimit(1)
                Text(story.song.artist).font(.mono(14, light: true)).foregroundStyle(.soft).lineLimit(1)
            }
            Spacer(minLength: 0)
            Text(days == 0 ? "today" : days == 1 ? "yesterday" : "\(days) days ago").font(.mono(14, light: true)).foregroundStyle(.soft)
        }
        .padding(.vertical, 10).contentShape(.rect).accessibilityElement(children: .combine)
    }
}
