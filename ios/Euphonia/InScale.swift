import Foundation

// What the number on each trending slide means, in the site's own words (inScale.js, where the sources are). A different kind for each
// of the ten slides in a list, worked out from that number.
enum InScale {
    static let day = 86400.0
    private static let middle = 0.004, average = 20_000.0 // Dollars a stream, and a song's streams in a year

    static func whole(_ value: Double) -> String { Int(value.rounded()).full }
    // "5,900", "1.1 billion"
    static func about(_ value: Double) -> String {
        guard value > 0 else { return "0" }
        let step = pow(10, floor(log10(value)) - 1)
        let near = (value / step).rounded() * step
        let (size, unit) = value < 1e6 ? (1, "") : near >= 1e12 ? (1e12, " trillion") : near >= 1e9 ? (1e9, " billion") : (1e6, " million")
        let places = near / size < 1 ? 2 : near / size < 10 ? 1 : 0
        return (near / size).formatted(.number.precision(.fractionLength(0...places)).locale(Locale(identifier: "en_US"))) + unit
    }
    private static func pay(_ streams: Double) -> String { "$\(about(streams * 0.003)) to $\(about(streams * 0.005))" }
    private static func span(_ days: Double) -> String {
        let units = [("minutes", 1 / 1440.0, 100.0), ("hours", 1 / 24.0, 48), ("days", 1, 100), ("months", 30.44, 24), ("years", 365.25, .infinity)]
        let (unit, size, _) = units.first { days / $0.1 < $0.2 }!
        return "\(about(max(2, (days / size).rounded()))) \(unit)"
    }
    private static func forEach(_ ratio: Double, _ things: String) -> String {
        ratio >= 1.5 ? "\(about(ratio)) plays for every one of \(things)" : "one play for every \(about(max(1, 1 / ratio))) of \(things)"
    }
    private static func songsWith(_ streams: Double) -> String {
        let tiers = [(1e9, "a billion", "just 29"), (5e8, "500 million", "about 220"), (1e8, "100 million", "about 5,000"), (5e7, "50 million", "about 12,000"),
                     (1e7, "10 million", "about 71,000"), (1e6, "a million", "about 550,000"), (1e5, "100,000", "about 2.9 million"), (1e3, "1,000", "about 29 million")]
        let (_, mark, count) = tiers.first { streams >= $0.0 } ?? tiers[7]
        return "Of 253 million songs, \(count) got \(mark) in 2025."
    }
    private static func artistsWith(_ count: String, _ dollars: String) -> String { "Of 13 million artists on Spotify, about \(count) made \(dollars) in 2025." }

    // `plays` is the song's streams worldwide on the latest day.
    static func global(_ index: Int, _ plays: Int) -> String {
        let day = Double(plays)
        switch index < 10 ? index : 1 + (index - 1) % 9 { // Only number one gets the first line
        case 0: return "Nothing on Spotify was played more that day. That's \(about(day / 86400)) plays every second, all day and all night."
        case 1: return "\(songsWith(1e6)) This one got there in \(span(1e6 / day))."
        case 2: return "A play counts after 30 seconds. Add them up, and people gave it at least \(whole(floor(day * 30 / 86400))) days in just one."
        case 3: return "\(artistsWith("1,500", "$1 million")) This one song gets there in \(span(1e6 / middle / day))."
        case 4: return "A year of days like this would be \(about(day * 365)) plays. \(songsWith(day * 365))"
        case 5: return "It took the Eras Tour 21 months to play to 10 million people. This song gets that many plays in \(span(10_168_008 / day))."
        case 6: return "Woodstock drew about 400,000 people and became a legend. This song draws that many plays every \(span(400_000 / day))."
        case 7: return "About 106,000 new songs come out every day. Split this one's day between them and they'd get \(about(day / 106_000)) plays each."
        case 8: return "Of 253 million songs, 120 million got 10 plays or fewer in 2025. This got about \(about(day / 86400 * 5)) while you read that."
        default: return "\(artistsWith("100,000", "$7,300")) This song makes that in about \(span(7300 / middle / day))."
        }
    }

    // The same, in the US.
    static func us(_ index: Int, _ plays: Int, now: Date = .now) -> String {
        let day = Double(plays)
        switch index % 10 {
        case 0: return "150 US streams count as one sale. So that's \(about(day / 150)) copies in a day, and at this pace, platinum in \(span(1.5e8 / day))."
        case 1: return "Americans play about 3.8 billion songs a day. At least 1 in every \(about(1.4e12 / 365 / day)) of those was this one."
        case 2: return "Americans buy about 128,000 vinyl records a day. This song got \(forEach(day / (46.8e6 / 365), "them"))."
        case 3: return "Your heart beats about 100,000 times a day. America played this song \(about(max(2, (day / 1e5).rounded()))) times for every beat."
        case 4: return "As 99 cent downloads, this one day would've made $\(about(day * 0.99)). As streams, it's roughly \(pay(day))."
        case 5: return "The average song gets about 20,000 plays a year. To match this one day, it'd have had to start in \(Calendar(identifier: .gregorian).component(.year, from: now) - Int((day / average).rounded()))."
        case 6: return "\(artistsWith("13,800", "$100,000")) US plays alone get it there in \(span(1e5 / middle / day))."
        case 7:
            let then = now.addingTimeInterval(1.5e9 / day * Self.day).formatted(.dateTime.month(.wide).year().locale(Locale(identifier: "en_US")))
            return "Diamond takes 1.5 billion US streams. Starting from zero today, this pace gets there in \(then)."
        case 8: return "1,000 paid US streams count as one album sold. In one day, this one song did the work of up to \(about(day / 1000)) albums."
        default: return "It takes about 3 minutes to hear a song. In that time, Americans start this one another \(about(day * 3 / 1440)) times."
        }
    }

    // `tracks` are an album's songs: how often each was played, and how many milliseconds it lasts.
    static func album(_ index: Int, _ tracks: [(streams: Int, ms: Int)], out: Date?, now: Date = .now) -> String? {
        let counts = tracks.map { Double($0.streams) }.sorted(by: >), total = counts.reduce(0, +)
        guard total >= average * 2 else { return nil }
        let few = 4, each = total / Double(tracks.count), least = counts.last!
        let line: String? = switch index % 10 {
        case 0:
            out.map { max(2, (now.timeIntervalSince($0) / day).rounded()) }
                .map { "To get there in the \(whole($0)) days it's been out, you'd need \(about(total / $0 / 24)) plays an hour, day and night." }
        case 1:
            played(total, tracks.reduce(0) { $0 + Double($1.streams) * Double($1.ms) } / (day * 1000))
        case 2:
            tracks.count < few ? nil : halves(counts, total)
        case 3:
            "The US counts 1,500 streams as one album sold. By that math, the world has bought this one \(about(total / 1500)) times."
        case 4:
            "Its biggest song has \(about(counts[0])) plays. \(songsWith(counts[0]))"
        case 5:
            people(total / 8.2e9)
        case 6:
            tracks.count >= few && least >= average ? "Even its least played song has \(about(least)) plays. \(songsWith(least))" : nil
        case 7:
            "\(artistsWith("81,000", "$10,000")) This album made about \(total * middle >= 2e4 ? "\(about(total * middle / 1e4)) times that" : "$\(about(total * middle))")."
        case 8:
            "One play pays half a cent at best. Stack up all of these and it's roughly \(pay(total))."
        default:
            each < average * 2 ? nil : "That's \(about(each)) plays a song. The average song would need about \(span(each / average * 365.25)) to get that far."
        }
        return line ?? "The average song gets about 20,000 plays a year. It'd take \(about(total / average)) of them to match this in one."
    }

    private static func played(_ total: Double, _ long: Double) -> String? {
        long < 200 * 365.25 ? nil : "Played back to back, \(about(total)) plays is \(span(long)) of music. Recorded sound has only existed for about 150."
    }
    private static func halves(_ counts: [Double], _ total: Double) -> String {
        var sum = 0.0
        let half = counts.firstIndex { sum += $0; return sum >= total / 2 }! + 1
        if half == 1 { return "One song alone has \(whole(counts[0] / total * 100))% of those plays. That's more than the other \(counts.count - 1) put together." }
        return "Half of that comes from \(half) of its \(counts.count) songs. Music's lopsided: 0.2% of all songs get over two thirds of plays."
    }
    private static func people(_ share: Double) -> String {
        if share >= 1 { return "Give every play to a different person and you'd reach everyone alive, with plays to spare." }
        return "Give every play to a different person and you'd reach \(share >= 0.5 ? "\(whole(share * 100))% of everyone" : "1 in every \(about((1 / share).rounded())) people") alive."
    }
}
