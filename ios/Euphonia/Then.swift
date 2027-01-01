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

// A hit from years ago that only just reached one of Spotify's daily charts.
struct Comeback: Identifiable {
    var song: Song
    var year: Int
    var place: String // "in the US"
    var days: Int // Ever on that chart
    var plays: Int
    var date: Date
    var id: String { song.id }

    var line: String {
        let chart = "Spotify's daily top 200 \(place)", age = Calendar(identifier: .gregorian).component(.year, from: date) - year
        return days == 1 ? "\(song.name) was a hit in \(year). \(age) years later, it just had its first day ever on \(chart)."
            : "\(song.name) was a hit in \(year). \(age) years later, it's on \(chart), where it has only ever spent \(days) days."
    }
    var short: String {
        let chart = place == "in the US" ? "US" : place == "in the UK" ? "UK" : "Global"
        return "Hit in \(year) · \(chart), \(days == 1 ? "first day" : "\(days) days")"
    }
}

private extension Date {
    var shortDay: String { formatted(Date.FormatStyle(timeZone: .gmt).month(.abbreviated).day()) }
}

// What was playing when they were 17? The year they pick stays on this phone.
struct YearPart: View {
    @AppStorage("yourYear") private var own = 0
    @State private var found: (years: [Int: Year], day: Date)?
    @State private var hasFailed = false
    @Environment(AppModel.self) private var app

    var body: some View {
        let year = Year.all.contains(own) ? own : Year.story
        Part(big: "What was playing when you were 17?") {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline) {
                    Text("The year you turned 17").font(.mono(15, light: true)).foregroundStyle(.soft)
                    Spacer()
                    Text(String(year)).figure(34).contentTransition(.numericText(value: Double(year))).animation(.snappy(duration: 0.25), value: year)
                }
                .accessibilityHidden(true)
                Slider(value: Binding { Double(year) } set: { own = Int($0) }, in: Double(Year.all.lowerBound)...Double(Year.all.upperBound), step: 1) { Text("The year you turned 17") }
                    .tint(.ink).accessibilityValue(String(year)).sensoryFeedback(.selection, trigger: own)
                HStack { Text(String(Year.all.lowerBound)); Spacer(); Text(String(Year.all.upperBound)) }.font(.mono(13, light: true)).foregroundStyle(.soft).accessibilityHidden(true)
            }
            .padding(.horizontal, 16).padding(.bottom, 18)
            if let found, let hits = found.years[year], let top = hits.hits.first {
                let list = hits.hits.map(\.song)
                SongLead(song: top.song, kind: "Most played from \(String(year))", count: top.daily, note: "streams on \(found.day.shortDay), about \(Year.pace(top.daily))", line: hits.line(year), play: "play \(String(year))", list: list)
                VStack(spacing: 0) { ForEach(hits.hits.dropFirst()) { hit in SongRow(song: hit.song, list: list, note: "No. \(hit.place) then") } }.padding(.horizontal, 16)
                Text("From Billboard's hundred biggest US songs of \(String(year)), by Spotify streams on \(found.day.shortDay).").font(.mono(13, light: true)).foregroundStyle(.soft).padding(.horizontal, 16).padding(.top, 12)
            } else if hasFailed {
                Problem(text: "Couldn't load these") { Task { await load() } }
            } else {
                Waiting().frame(height: 330, alignment: .topLeading)
            }
        }
        .task { if found == nil { await load() } }
    }

    private func load() async {
        hasFailed = false
        do { found = try await Site.fetchYears() } catch { hasFailed = !(error is CancellationError) }
    }
}

struct ComebacksPart: View {
    let songs: [Comeback]

    var body: some View {
        // The one most people are playing among the newest leads.
        let lead = songs.prefix(3).max { $0.plays < $1.plays }!, others = songs.filter { $0.id != lead.id }, list = [lead.song] + others.map(\.song)
        Part(big: "Old songs, new to the charts") {
            SongLead(song: lead.song, kind: "A hit in \(String(lead.year))", count: lead.plays, note: "streams \(lead.place) on \(lead.date.shortDay)", line: lead.line, play: "play it", list: list)
            VStack(spacing: 0) { ForEach(others) { SongRow(song: $0.song, list: list, detail: $0.short) } }.padding(.horizontal, 16)
            Text("Days each song has ever been in Spotify's daily top 200, as Kworb counts them.").font(.mono(13, light: true)).foregroundStyle(.soft).padding(.horizontal, 16).padding(.top, 12)
        }
    }
}

// One song, big, with what its number says.
private struct SongLead: View {
    let song: Song
    let kind: String, count: Int, note: String, line: String, play: String
    let list: [Song]
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player

    var body: some View {
        let isPlaying = player.isOn(song) && player.isPlaying, isKept = app.library.hasSong(song.id)
        VStack(alignment: .leading, spacing: 0) {
            Button { app.showAlbum(of: song) } label: { Color.clear.aspectRatio(1, contentMode: .fit).overlay { Picture(url: song.image?.cover(.large)) }.clipped().contentShape(.rect) }
                .buttonStyle(Pressed()).accessibilityLabel("\(song.name) by \(song.artist): see the album")
            Text(kind.uppercased()).padding(.top, 16)
            Text(song.name).headline(26).lineLimit(2).padding(.top, 4)
            Text(song.artist).font(.mono(16, light: true)).foregroundStyle(.soft).padding(.top, 3)
            Text(count.full).figure(44).foregroundStyle(.streams).lineLimit(1).minimumScaleFactor(0.6).padding(.top, 10)
            Text(note).font(.mono(13, light: true)).foregroundStyle(.soft)
            Text(line).font(.mono(15)).lineSpacing(3).fixedSize(horizontal: false, vertical: true).padding(.top, 12)
            HStack(spacing: 8) {
                Button { player.toggle(song, in: list) } label: { PillLabel(isPlaying ? "pause" : play, isPlaying ? .pause : .play, isFirst: true) }.buttonStyle(Pill(isOn: true))
                Button { isKept ? app.library.remove(song.id) : app.library.add(song) } label: { PillLabel(isKept ? "added" : "add", isKept ? .check : .add, isFirst: true) }.buttonStyle(Pill()).sensoryFeedback(.success, trigger: isKept)
            }
            .padding(.top, 14).padding(.bottom, 14)
        }
        .padding(.horizontal, 16)
    }
}
