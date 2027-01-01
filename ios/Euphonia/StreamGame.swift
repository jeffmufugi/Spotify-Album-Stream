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
