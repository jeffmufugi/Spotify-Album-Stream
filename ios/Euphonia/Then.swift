import SwiftUI

// The biggest songs of a year, in the order they're played now (the site's years.json).
struct Year {
    struct Hit: Identifiable {
        var song: Song
        var place: Int // On Billboard's list of that year's hundred biggest in the US
        var daily: Int // Streams in the past day
        var id: String { song.id }
    }
    var first: (name: String, artist: String) // That year's number one
    var hits: [Hit]

    static let all = 1960...2026
    // Until they pick one, a year with a good story. The site's, a new one each day (yearWords.js).
    static var story: Int { [1999, 1983, 2005, 1977, 1997, 2012, 1991, 1967, 2003, 1985][Int(Date.now.timeIntervalSince1970 / 86400) % 10] }

    func line(_ year: Int) -> String {
        guard let top = hits.first else { return "" }
        if top.place == 1 { return "\(top.song.name) was the biggest song in the US in \(year). Of that year's hundred biggest, it's still the one people play most." }
        let by = first.artist.components(separatedBy: " feat. ")[0], ago = Calendar(identifier: .gregorian).component(.year, from: .now) - year
        return "In \(year) the biggest song in the US was \(first.name) by \(by). \(top.song.name) was No. \(top.place). \(ago > 1 ? "\(ago) years on, it's" : "It's") the one people play most now."
    }

    static func pace(_ daily: Int) -> String {
        let second = Double(daily) / 86400
        return second >= 2 ? "\(Int(second.rounded())) times a second" : "\(Int((second * 60).rounded())) times a minute"
    }
}

private extension Date {
    var shortDay: String { formatted(Date.FormatStyle(timeZone: .gmt).month(.abbreviated).day()) }
}

// What was playing when they were 17? A ruler of years under the year's biggest song: the cover changes as it's dragged, and
// once the music is on, so does that. The year they pick stays on this phone.
struct YearPart: View {
    @AppStorage("yourYear") private var own = 0
    @State private var found: (years: [Int: Year], day: Date)?
    @State private var hasFailed = false
    @State private var started: Set<String> = [] // The songs last played from here
    @State private var isSwiping = false
    @State private var picked: String? // One of the year's songs, or else its first
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player

    var body: some View {
        let year = Year.all.contains(own) ? own : Year.story
        Part(big: "What was playing when you were 17?") {
            if let found, let hits = found.years[year], let top = hits.hits.first {
                let shown = hits.hits.first { $0.id == picked } ?? top
                VStack(alignment: .leading, spacing: 0) {
                    cover(year, shown.song, hits.hits.map(\.song)).padding(.horizontal, 16)
                    Ruler(values: Array(Year.all), value: year, name: "The year you turned 17") { own = $0 }.padding(.top, 14).padding(.bottom, 6)
                    row(hits.hits, shown).padding(.top, 8)
                    VStack(alignment: .leading, spacing: 6) {
                        Text(own == 0 ? "Swipe to the year you turned 17" : "Played \(Year.pace(shown.daily)) now").font(.inter(23)).tracking(-0.7).lineLimit(1).minimumScaleFactor(0.7)
                        Text(hits.line(year)).font(.mono(15)).lineSpacing(3).lineLimit(4, reservesSpace: true).minimumScaleFactor(0.85)
                    }
                    .padding(.horizontal, 16).padding(.top, 14)
                    VStack(alignment: .leading, spacing: 4) {
                        AddButton(song: shown.song)
                        RateSong(song: shown.song, hasStars: true).id(shown.id).padding(.top, 10)
                    }
                    .padding(.horizontal, 16).padding(.top, 12)
                    Text("From Billboard's hundred biggest US songs of \(String(year)), by Spotify streams on \(found.day.shortDay).").font(.mono(13, light: true)).foregroundStyle(.soft).padding(.horizontal, 16).padding(.top, 14)
                }
                .onChange(of: year) { picked = nil }
                // The player went on to another of these
                .onChange(of: player.song?.id) { if let next = hits.hits.first(where: { player.isOn($0.song) }) { picked = next.id } }
                .task(id: year) {
                    try? await Task.sleep(for: .seconds(0.3)) // Once they stop on a year
                    if !Task.isCancelled { follow(hits.hits.map(\.song)) }
                }
                .task { await getReady(found.years, from: year) }
            } else if hasFailed {
                Problem(text: "Couldn't load these") { Task { await load() } }
            } else {
                Waiting().frame(height: 560, alignment: .topLeading)
            }
        }
        .task { if found == nil { await load() } }
    }

    private func load() async {
        hasFailed = false
        do { found = try await Site.fetchYears() } catch { hasFailed = !(error is CancellationError) }
    }

    // Every year's cover, the closest first, so none is missing while they drag.
    private func getReady(_ years: [Int: Year], from year: Int) async {
        for other in years.keys.sorted(by: { abs($0 - year) < abs($1 - year) }) where !Task.isCancelled { _ = await Pictures.load(years[other]?.hits.first?.song.image?.cover(.small)) }
    }

    private func play(_ song: Song, _ list: [Song]) {
        started = Set(list.map(\.id))
        player.toggle(song, in: list)
    }

    // The music comes along to another year, if it was on.
    private func follow(_ list: [Song]) {
        guard player.isPlaying, let on = player.song, started.contains(on.id), !list.contains(where: player.isOn), let first = list.first else { return }
        play(first, list)
    }

    // A small cover with the year and the song beside it. A tap plays it, and a swipe goes to another year.
    private func cover(_ year: Int, _ song: Song, _ list: [Song]) -> some View {
        let isPlaying = player.isOn(song) && player.isPlaying
        return Button { if !isSwiping { play(song, list) } } label: {
            HStack(spacing: 14) {
                Picture(url: song.image?.cover(.large), first: song.image?.cover(.small)).id(song.id).frame(width: 136, height: 136)
                    .overlay(alignment: .bottomTrailing) { GlassPlay(isPlaying: isPlaying, size: 40, hasRing: player.isOn(song)).padding(8) }
                VStack(alignment: .leading, spacing: 0) {
                    Text(String(year)).figure(72).contentTransition(.numericText(value: Double(year))).animation(.snappy(duration: 0.2), value: year).lineLimit(1).minimumScaleFactor(0.7)
                    Text(SongNames.short(song.name)).font(.inter(21)).tracking(-0.7).lineLimit(1).minimumScaleFactor(0.8)
                    Text(song.artist).font(.mono(15, light: true)).foregroundStyle(.soft).lineLimit(1)
                }
                Spacer(minLength: 0)
            }
            .contentShape(.rect)
        }
        .buttonStyle(Pressed()).contextMenu { SongMenu(song: song) }
        .modifier(Flick(ids: Year.all.map(String.init), current: String(year), isSwiping: $isSwiping) { if let next = Int($0), abs(next - year) < 20 { own = next } }) // Not from the last year around to the first
        .accessibilityLabel("\(isPlaying ? "Pause" : "Play") \(song.name) by \(song.artist), from \(String(year))")
    }

    // The year's songs. A tap plays one, and puts it next to the year.
    private func row(_ hits: [Year.Hit], _ shown: Year.Hit) -> some View {
        ScrollViewReader { place in
            ScrollView(.horizontal) {
                HStack(alignment: .top, spacing: 10) {
                    ForEach(hits) { hit in
                        let isShown = hit.id == shown.id, isPlaying = player.isOn(hit.song) && player.isPlaying
                        Button { picked = hit.id; play(hit.song, hits.map(\.song)) } label: {
                            VStack(alignment: .leading, spacing: 5) {
                                Picture(url: hit.song.image?.cover(.small)).frame(width: 92, height: 92)
                                    .overlay(alignment: .bottomTrailing) { if isPlaying { GlassPlay(isPlaying: true, size: 28).padding(5) } }
                                    .overlay { if isShown { Rectangle().strokeBorder(Color.ink, lineWidth: 2) } }
                                Text(SongNames.short(hit.song.name)).font(.mono(13, light: !isShown)).lineLimit(1)
                            }
                            .frame(width: 92, alignment: .leading).contentShape(.rect)
                        }
                        .buttonStyle(Pressed()).contextMenu { SongMenu(song: hit.song) }.id(hit.id)
                        .accessibilityLabel("\(isPlaying ? "Pause" : "Play") \(hit.song.name) by \(hit.song.artist), number \(hit.place) then").accessibilityAddTraits(isShown ? .isSelected : [])
                    }
                }
            }
            .scrollIndicators(.hidden)
            .contentMargins(.horizontal, 16, for: .scrollContent)
            .contentMargins(.bottom, 0, for: .scrollContent)
            .onChange(of: shown.id) { withAnimation(.snappy(duration: 0.35)) { place.scrollTo(shown.id, anchor: shown.id == hits.first?.id ? .leading : .center) } }
        }
        .frame(height: 118)
        .sensoryFeedback(.selection, trigger: picked) { _, new in new != nil }
    }
}
