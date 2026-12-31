import SwiftUI

// A song about to pass a big round number, the way the site counts them (milestones.js).
struct Race: Identifiable {
    static let billion = 1_000_000_000
    var song: Song
    var mark: Int
    var pace: Int // Streams in the past day
    var counted: Date
    var id: String { song.id }

    var at: Date { counted.addingTimeInterval(Double(mark - (song.streams ?? 0)) / Double(pace) * 86400) }
    var days: Int { max(0, Int((at.timeIntervalSinceNow / 86400).rounded(.up))) }
    var wait: String { days == 0 ? "any moment now" : days == 1 ? "about a day" : "about \(days) days" }
    var name: String { song.name.replacing(#/\s*[(\[](feat|with|from)\b.*$/#.ignoresCase(), with: "") } // Guests make some too long

    // Never past the mark, as nobody has counted that yet.
    func streams(at now: Date) -> Int { min(mark - 1, (song.streams ?? 0) + Int(Double(pace) * max(0, now.timeIntervalSince(counted)) / 86400)) }

    static func say(_ mark: Int) -> String { mark >= billion ? "\(mark / billion) billion" : "\(mark / 1_000_000) million" }
    static func next(_ streams: Int) -> Int { [100_000_000, 250_000_000, 500_000_000].first { $0 > streams } ?? (streams / billion + 1) * billion }

    // Those that get there within four months, the soonest first.
    static func all(_ charts: Charts, _ daily: [String: Int]) -> [Race] {
        guard let counted = charts.updated else { return [] }
        return charts.everySong.compactMap { song in
            guard let pace = daily[song.id], pace > 0, let streams = song.streams, streams > 0 else { return nil }
            let race = Race(song: song, mark: next(streams), pace: pace, counted: counted)
            return race.days <= 120 ? race : nil
        }.sorted { $0.at < $1.at }
    }
}

struct RacePart: View {
    let races: [Race]
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player
    @Environment(\.accessibilityReduceMotion) private var isStill

    var body: some View {
        let lead = races.first { $0.mark >= Race.billion } ?? races[0]
        let others = races.filter { $0.id != lead.id }.prefix(6), list = [lead.song] + others.map(\.song)
        let isPlaying = player.isOn(lead.song) && player.isPlaying, isKept = app.library.hasSong(lead.id)
        Part(big: "Race to \(Race.say(lead.mark))", note: "Estimates, at each song's pace on Spotify in the past day") {
            VStack(alignment: .leading, spacing: 0) {
                Button { app.showAlbum(of: lead.song) } label: { Color.clear.aspectRatio(4 / 3, contentMode: .fit).overlay { Picture(url: lead.song.image?.cover(.large)) }.clipped().contentShape(.rect) }
                    .buttonStyle(Pressed()).accessibilityLabel("\(lead.name) by \(lead.song.artist): see the album")
                Text(lead.name.uppercased()).headline(24).lineLimit(2).padding(.top, 16)
                Text(lead.song.artist).font(.mono(16, light: true)).foregroundStyle(.soft).padding(.top, 3)
                TimelineView(.animation(minimumInterval: 0.1, paused: isStill)) { now in
                    Text(lead.streams(at: now.date).full).figure(50).foregroundStyle(.streams).lineLimit(1).minimumScaleFactor(0.6)
                }
                .padding(.top, 10)
                .accessibilityElement().accessibilityLabel("About \(lead.streams(at: .now).full) streams")
                Color.streams.frame(height: 3).scaleEffect(x: Double(lead.streams(at: .now)) / Double(lead.mark), anchor: .leading).background(Color.rule).accessibilityHidden(true)
                Text("\(lead.wait) to go\(lead.days > 0 ? ", around \(lead.at.formatted(.dateTime.month(.abbreviated).day()))" : "")").padding(.top, 12)
                HStack(spacing: 8) {
                    Button { player.toggle(lead.song, in: list) } label: { PillLabel(isPlaying ? "pause" : "play it", isPlaying ? .pause : .play, isFirst: true) }.buttonStyle(Pill(isOn: true))
                    Button { isKept ? app.library.remove(lead.id) : app.library.add(lead.song) } label: { PillLabel(isKept ? "added" : "add", isKept ? .check : .add, isFirst: true) }.buttonStyle(Pill()).sensoryFeedback(.success, trigger: isKept)
                }
                .padding(.top, 14).padding(.bottom, 18)
            }
            .padding(.horizontal, 16)
            VStack(spacing: 0) {
                ForEach(others) { race in SongRow(song: race.song, list: list, detail: "\(Race.say(race.mark)) · \(race.wait)") }
            }
            .padding(.horizontal, 16)
        }
    }
}
