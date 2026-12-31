import SwiftUI

// A famous album with its anniversary today or around now, picked like on the site (anniversaries.js).
struct Birthday: Identifiable {
    var album: Album // From Apple Music, whose page needs no lookup
    var spotify: String? // Its page here, with streams and ratings
    var apple: Int // Its number on Apple Music
    var year: Int
    var years: Int
    var offset: Int // Days from today
    var fame: Int
    var songs: [Song] = []
    var id: Int { apple }

    // "30 years old today", "turned 30 on Monday", "turns 30 tomorrow"
    var says: String {
        if offset == 0 { return "\(years) \(years == 1 ? "year" : "years") old today" }
        let day = offset == -1 ? "yesterday" : offset == 1 ? "tomorrow" : "on \(Date.now.addingTimeInterval(Double(offset) * 86400).formatted(.dateTime.weekday(.wide)))"
        return "\(offset < 0 ? "turned" : "turns") \(years) \(day)"
    }

    private var score: Double { (offset == 0 ? 100 : 0) - Double(abs(offset)) + (years % 10 == 0 ? 3 : years % 5 == 0 ? 1.5 : 0) + Double(fame) / 8 }

    // One from today leads, or else the most famous around now. The others follow by date.
    static func pick(_ days: JSON, now: Date = .now) -> [Birthday] {
        let calendar = Calendar(identifier: .gregorian)
        let all = (-6...6).flatMap { offset -> [Birthday] in
            guard let date = calendar.date(byAdding: .day, value: offset, to: now) else { return [] }
            let parts = calendar.dateComponents([.year, .month, .day], from: date)
            return days[String(format: "%02d-%02d", parts.month!, parts.day!)].list.compactMap { json in
                guard let year = json.year.number, let apple = json.apple.number, let name = json.name.text, parts.year! > year else { return nil }
                let album = Album(id: "apple-\(apple)", name: name, artist: json.artist.text ?? "", year: year)
                return Birthday(album: album, spotify: json.id.text, apple: apple, year: year, years: parts.year! - year, offset: offset, fame: json.fame.number ?? 0)
            }
        }
        let best = all.sorted { $0.score > $1.score }.prefix(6)
        return best.prefix(1) + best.dropFirst().sorted { ($0.offset, -$0.fame) < ($1.offset, -$1.fame) }
    }

    // With their covers and songs, from one free lookup at Apple. The ones it doesn't have are left out.
    static func fetch() async throws -> [Birthday] {
        let picked = pick(try await Site.fetch(Site.address("/anniversaries.json")))
        guard !picked.isEmpty else { return [] }
        let results = try await AppleMusic.lookUp(picked.map(\.apple), "song", most: 30, sort: nil)
        return picked.compactMap { birthday in
            let theirs = results.filter { $0.collectionId.number == birthday.apple }
            guard let cover = theirs.first?.artworkUrl100.text else { return nil }
            func image(_ size: Int) -> URL? { URL(string: cover.replacingOccurrences(of: "100x100bb", with: "\(size)x\(size)bb")) }
            var birthday = birthday
            birthday.album.image = image(1000)
            birthday.album.apple = theirs.first?.collectionViewUrl.asURL
            birthday.songs = theirs.compactMap { json in
                guard json.kind.text == "song", let id = json.trackId.number, let name = json.trackName.text, let preview = json.previewUrl.asURL else { return nil }
                return Song(id: "apple-\(id)", name: name, artist: birthday.album.artist, albumID: birthday.album.id, image: image(300), preview: preview, apple: json.trackViewUrl.asURL, albumName: birthday.album.name)
            }
            return birthday
        }
    }
}

struct BirthdayPart: View {
    let birthdays: [Birthday]
    @State private var streams: Int?
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player

    var body: some View {
        let lead = birthdays[0], isPlaying = isOn(lead) && player.isPlaying
        VStack(alignment: .leading, spacing: 0) {
            Text((lead.offset == 0 ? "On this day" : "Birthdays this week").uppercased()).headline(32).accessibilityAddTraits(.isHeader).padding(.bottom, 14)
            Button { app.show(.album(lead.album)) } label: { Picture(url: lead.album.image).aspectRatio(1, contentMode: .fit) }
                .buttonStyle(Pressed()).accessibilityLabel("\(lead.album.name) by \(lead.album.artist): see the album")
            RainbowText(lead.says).padding(.top, 16)
            Text(lead.album.name.uppercased()).headline(24).lineLimit(2).padding(.top, 4)
            Text("\(lead.album.artist) · \(String(lead.year))").font(.mono(16, light: true)).foregroundStyle(.soft).padding(.top, 3)
            if let streams {
                Text(streams >= Race.billion ? "\((Double(streams) / 1e9).formatted(.number.precision(.fractionLength(0...1)))) billion" : "\(streams / 1_000_000) million").figure(50).foregroundStyle(.streams).padding(.top, 10)
                    .accessibilityLabel("\(streams.full)")
                Text("streams on Spotify so far")
            }
            HStack(spacing: 8) {
                Button { toggle(lead) } label: { PillLabel(isPlaying ? "pause" : "play it", isPlaying ? .pause : .play, isFirst: true) }.buttonStyle(Pill(isOn: true)).disabled(lead.songs.isEmpty)
                if streams != nil, let page = page(of: lead) { Button { app.show(.album(page)) } label: { PillLabel("rate it", .arrow) }.buttonStyle(Pill()) }
            }
            .padding(.top, 14).padding(.bottom, 12)
            ForEach(birthdays.dropFirst()) { birthday in row(birthday) }
        }
        .padding(.horizontal, 16)
        .task(id: lead.id) {
            guard let page = page(of: lead), let songs = try? await Site.fetchTracks(page) else { return }
            let total = songs.reduce(0) { $0 + ($1.streams ?? 0) }
            if total >= 1_000_000 { streams = total }
        }
    }

    // Only once its streams came in, as the page needs the same lookup.
    private func page(of birthday: Birthday) -> Album? {
        birthday.spotify.map { Album(id: $0, name: birthday.album.name, artist: birthday.album.artist, image: birthday.album.image, year: birthday.year) }
    }
    private func isOn(_ birthday: Birthday) -> Bool { birthday.songs.contains { player.isOn($0) } }
    private func toggle(_ birthday: Birthday) { if isOn(birthday) { player.isPlaying ? player.pause() : player.resume() } else { player.play(birthday.songs) } }

    private func row(_ birthday: Birthday) -> some View {
        let isPlaying = isOn(birthday) && player.isPlaying
        return HStack(spacing: 12) {
            Button { toggle(birthday) } label: {
                Picture(url: birthday.songs.first?.image ?? birthday.album.image).frame(width: 60, height: 60)
                    .overlay { if !birthday.songs.isEmpty { IconView(isPlaying ? .pause : .play, size: 12).foregroundStyle(.black).frame(width: 28, height: 28).background(.white.opacity(0.9), in: .circle) } }
            }
            .disabled(birthday.songs.isEmpty).accessibilityLabel("\(isPlaying ? "Pause" : "Play") \(birthday.album.name)")
            Button { app.show(.album(birthday.album)) } label: {
                HStack {
                    VStack(alignment: .leading, spacing: 1) {
                        Text(birthday.album.name)
                        Text(birthday.album.artist).font(.mono(16, light: true)).foregroundStyle(.soft)
                        Text(birthday.says).font(.mono(14))
                    }
                    .lineLimit(1)
                    Spacer(minLength: 0)
                }
                .contentShape(.rect)
            }
        }
        .buttonStyle(Pressed())
        .padding(.vertical, 6)
    }
}
