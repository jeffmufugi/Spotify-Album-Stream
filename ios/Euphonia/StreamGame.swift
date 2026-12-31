import SwiftUI

// "Which has more streams?" The same ten matchups a day as on the site (streamGame.js), so everyone plays the same game,
// and what's played here goes on there. They change at midnight in New York.
struct Matchups {
    static let rounds = 10
    var day: String
    var pairs: [[Song]]
    var picks: [Int] = []

    var results: [Bool] { zip(pairs, picks).map { Self.isRight($0, $1) } }
    var score: Int { results.filter(\.self).count }
    var isDone: Bool { picks.count >= Self.rounds }

    static func isRight(_ pair: [Song], _ side: Int) -> Bool { (pair[side].streams ?? 0) >= (pair[1 - side].streams ?? 0) }

    static var today: String {
        var style = Date.ISO8601FormatStyle(timeZone: TimeZone(identifier: "America/New_York")!)
        style = style.year().month().day()
        return Date.now.formatted(style)
    }
    static func number(_ day: String) -> Int { ((try? Date("\(day)T00:00:00Z", strategy: .iso8601)).map { Int($0.timeIntervalSince1970) } ?? 0) / 86400 }
    static func gameNumber(_ day: String) -> Int { number(day) - number("2026-12-30") + 1 }

    // How many times bigger the winner is, from the easy start to the close end.
    private static let gaps: [(Double, Double)] = [(2, 6), (2, 6), (1.7, 4), (1.45, 2.5), (1.35, 2.2), (1.25, 1.9), (1.2, 1.7), (1.12, 1.5), (1.08, 1.35), (1.05, 1.28)]

    // The first two songs in `order` that fit the gap. It widens when none do.
    private static func findPair(_ order: [Song], _ gap: (low: Double, high: Double)) -> [Song]? {
        for widen in 0..<6 {
            let least = 1 + (gap.low - 1) / (1 + Double(widen) * 0.4), most = gap.high * Double(1 + widen)
            for (index, a) in order.enumerated() {
                let b = order[(index + 1)...].first { song in
                    let one = Double(a.streams ?? 0), other = Double(song.streams ?? 0), times = max(one, other) / min(one, other)
                    return song.artist != a.artist && times >= least && times <= most
                }
                if let b { return [a, b] }
            }
        }
        return nil
    }

    // The same number from 0 to 1 for the same text as on the site.
    static func chance(_ text: String) -> Double {
        var hash: UInt32 = 2166136261
        for unit in text.utf16 { hash = (hash ^ UInt32(unit)) &* 16777619 }
        hash = (hash ^ (hash >> 16)) &* 2246822507
        hash = (hash ^ (hash >> 13)) &* 3266489909
        return Double(hash ^ (hash >> 16)) / 4294967296
    }

    static func make(_ day: String, _ songs: [Song]) -> Matchups? {
        var order = songs.map { ($0, chance("\(day) \($0.id)")) }.sorted { $0.1 < $1.1 }.map(\.0)
        var pairs: [[Song]] = []
        for (round, gap) in gaps.enumerated() {
            guard let pair = findPair(order, gap) else { return nil }
            order.removeAll { $0.id == pair[0].id || $0.id == pair[1].id }
            pairs.append(chance("\(day) side \(round)") < 0.5 ? pair : pair.reversed())
        }
        return Matchups(day: day, pairs: pairs)
    }
}

// Today's game and the record, kept like the site keeps them, as its own game page shares them.
@MainActor @Observable
final class StreamGame {
    static let keys = ["dailyGame", "gameRecord"]
    private(set) var entries: Entry
    @ObservationIgnored var changed: () -> Void = {}

    init() {
        entries = Self.keys.reduce(into: [:]) { found, key in
            found[key] = UserDefaults.standard.data(forKey: key).flatMap { try? JSONSerialization.jsonObject(with: $0) }
        }
    }

    // The one that's been started, which keeps its counts until it's over.
    func saved(_ day: String) -> Matchups? {
        let json = JSON(entries["dailyGame"])
        let pairs = json.pairs.list.map { $0.list.compactMap { ($0.value as? Entry).flatMap(Song.init(entry:)) } }
        guard json.day.text == day, pairs.count == Matchups.rounds, pairs.allSatisfy({ $0.count == 2 }) else { return nil }
        return Matchups(day: day, pairs: pairs, picks: json.picks.list.compactMap(\.number).filter { $0 == 0 || $0 == 1 })
    }

    // It still counts while today's game is open.
    func streak(_ day: String) -> Int {
        let record = JSON(entries["gameRecord"])
        guard let last = record.last.text, Matchups.number(day) - Matchups.number(last) <= 1 else { return 0 }
        return record.streak.number ?? 0
    }

    func pick(_ side: Int, in game: Matchups) {
        guard !game.isDone else { return }
        var next = game
        next.picks.append(side)
        save("dailyGame", ["day": next.day, "pairs": next.pairs.map { $0.map(\.entry) }, "picks": next.picks])
        let record = JSON(entries["gameRecord"])
        if next.isDone, record.last.text != next.day {
            let streak = streak(next.day) + 1
            save("gameRecord", ["best": record.best.number ?? 0, "bestDaily": max(record.bestDaily.number ?? 0, next.score), "streak": streak,
                                "longest": max(record.longest.number ?? 0, streak), "last": next.day])
        }
        changed()
    }

    // From the site's game page.
    func hear(_ key: String, _ value: Any) { if Self.keys.contains(key), !(value is NSNull) { save(key, value) } }

    private func save(_ key: String, _ value: Any) {
        entries[key] = value
        if let data = try? JSONSerialization.data(withJSONObject: value) { UserDefaults.standard.set(data, forKey: key) }
    }
}

// The daily game, played right on Discover. Nothing is saved before the first pick.
struct GamePart: View {
    let charts: Charts
    @State private var day = Matchups.today
    @State private var fresh: Matchups?
    @State private var answer: (round: Int, side: Int)? // The one still up
    @Environment(AppModel.self) private var app
    @Environment(\.scenePhase) private var phase

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let game = app.game.saved(day) ?? fresh { board(game) }
        }
        .onAppear { renew() }
        .onChange(of: phase) { if phase == .active { renew() } }
        .sensoryFeedback(trigger: answer?.round) { _, round in
            guard let round, let game = app.game.saved(day), let side = answer?.side else { return nil }
            return Matchups.isRight(game.pairs[round], side) ? .success : .error
        }
    }

    private func renew() {
        let now = Matchups.today
        if now != day { answer = nil }
        guard now != day || fresh == nil else { return }
        day = now
        fresh = Matchups.make(now, charts.pool)
    }

    private func board(_ game: Matchups) -> some View {
        let round = min(answer?.round ?? game.picks.count, Matchups.rounds - 1)
        let pair = game.pairs[round]
        let side = answer?.side ?? (game.isDone ? game.picks[round] : nil)
        let isOver = game.isDone && answer == nil
        let streak = app.game.streak(day)
        return VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 3) {
                ForEach(0..<2, id: \.self) { place in
                    GameSong(song: pair[place], pair: pair, isPicked: side == place, wins: side == nil ? nil : Matchups.isRight(pair, place)) {
                        guard side == nil else { return }
                        app.game.pick(place, in: game)
                        withAnimation(.easeOut(duration: 0.3)) { answer = (round, place) }
                    }
                }
            }
            .id(round)
            .overlay { Text("or").font(.inter(18)).foregroundStyle(Rainbow.line).frame(width: 46, height: 46).background(.paper, in: .circle).offset(y: -44).accessibilityHidden(true) } // Clear of the counts
            VStack(alignment: .leading, spacing: 0) {
                Text("DAILY GAME #\(Matchups.gameNumber(day))\(streak > 0 ? " · \(streak) DAY STREAK" : "")")
                Text((isOver ? "You got \(game.score)/\(Matchups.rounds) today" : side == nil ? "Which has more streams?" : Matchups.isRight(pair, side!) ? "You got it" : "Not this one").uppercased())
                    .headline(32).padding(.top, 5).accessibilityAddTraits(.isHeader)
                HStack(spacing: 4) {
                    ForEach(0..<Matchups.rounds, id: \.self) { place in
                        Rectangle().fill(place < game.picks.count ? (game.results[place] ? Color.streams : Rainbow.colors[1]) : place == round ? .ink : .rule).frame(height: 3)
                    }
                }
                .padding(.vertical, 16)
                .accessibilityElement().accessibilityLabel("\(game.picks.count) of \(Matchups.rounds) played, \(game.score) right")
                if answer != nil {
                    Button { withAnimation(.easeOut(duration: 0.3)) { answer = nil } } label: { PillLabel(game.isDone ? "see your score" : "next, \(game.picks.count + 1)/\(Matchups.rounds)", .arrow) }.buttonStyle(Pill(isOn: true))
                } else if isOver {
                    Text("New game at midnight in New York.").font(.mono(15, light: true)).foregroundStyle(.soft).padding(.bottom, 14)
                    Button { app.show(.web("/game")) } label: { PillLabel("share it, or play endless", .arrow) }.buttonStyle(Pill())
                } else {
                    Text("Tap the bigger song. Ten a day, the same ten for everyone.").font(.mono(15, light: true)).foregroundStyle(.soft).frame(minHeight: 42, alignment: .top)
                }
            }
            .padding(.horizontal, 16).padding(.top, 18)
        }
    }
}

// One side of a matchup: its cover to pick, and its streams once they have.
private struct GameSong: View {
    let song: Song
    let pair: [Song]
    let isPicked: Bool
    let wins: Bool? // Once there's an answer
    let pick: () -> Void
    @Environment(Player.self) private var player

    var body: some View {
        let isPlaying = player.isOn(song) && player.isPlaying
        Button(action: pick) {
            Color.clear.aspectRatio(0.8, contentMode: .fit)
                .overlay { Picture(url: song.image?.cover(.large)).saturation(wins == false ? 0 : 1) }
                .overlay { LinearGradient(stops: [.init(color: .black.opacity(0.05), location: 0), .init(color: .black.opacity(0.72), location: 1)], startPoint: .top, endPoint: .bottom) }
                .overlay(alignment: .bottomLeading) {
                    VStack(alignment: .leading, spacing: 2) {
                        if let wins, let streams = song.streams {
                            Text(streams.full).figure(22).lineLimit(1).minimumScaleFactor(0.6).padding(.bottom, 2).opacity(wins ? 1 : 0.7).transition(.opacity)
                        }
                        Text(song.name).font(.inter(18)).tracking(-0.5).lineLimit(2)
                        Text(song.artist).font(.mono(14, light: true)).lineLimit(1)
                    }
                    .multilineTextAlignment(.leading).foregroundStyle(.white)
                    .padding(.horizontal, 14).padding(.bottom, 64)
                }
                .overlay(alignment: .topLeading) { if isPicked { IconView(.check, size: 16, weight: 2).foregroundStyle(.black).frame(width: 30, height: 30).background(.white, in: .circle).padding(12) } }
                .clipped().contentShape(.rect)
        }
        .buttonStyle(Pressed())
        .disabled(wins != nil)
        .accessibilityLabel("\(song.name) by \(song.artist)")
        .accessibilityValue(wins == nil ? "" : "\((song.streams ?? 0).full) streams")
        .overlay(alignment: .bottomLeading) {
            Button { player.toggle(song, in: pair) } label: {
                IconView(isPlaying ? .pause : .play, size: 13).foregroundStyle(.black).frame(width: 40, height: 40).background(.white.opacity(0.92), in: .circle).padding(12).contentShape(.rect)
            }
            .buttonStyle(Pressed())
            .accessibilityLabel("\(isPlaying ? "Pause" : "Play") \(song.name)")
        }
    }
}
