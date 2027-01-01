import SwiftUI

// Songs by artists who are new to the listener, one after another, to keep or skip. The same way the site picks them
// (useDiscoverMix.js, songPool.js, similarArtists.js).
struct LaneSong: Identifiable, Hashable {
    var song: Song
    var by: Artist.Face? // To follow
    var reason: String
    var id: String { song.id }
}

// The songs that were on before, so they don't come back.
enum Heard {
    private static let most = 500
    private static func key(_ song: Song) -> String { "\(AppleMusic.base(song.name)) \(song.artist)" }

    static func remember(_ song: Song) {
        let keys = UserDefaults.standard.stringArray(forKey: "laneHeard") ?? [], key = key(song)
        if keys.first != key { UserDefaults.standard.set(Array(([key] + keys.filter { $0 != key }).prefix(most)), forKey: "laneHeard") }
    }
    static func isNew() -> (Song) -> Bool {
        let heard = Set(UserDefaults.standard.stringArray(forKey: "laneHeard") ?? [])
        return { !heard.contains(key($0)) }
    }
}

@MainActor
enum Lane {
    static func isHit(_ song: Song) -> Bool { (song.streams ?? 0) >= 1_000_000_000 } // Everyone knows them, so they aren't a discovery

    // Whose songs the listener keeps already
    static func yours(_ library: Library) -> [Artist.Face] {
        var seen = Set<String>()
        let saved = library.songs.compactMap { song in song.artistID.map { Artist.Face(id: $0, name: song.artist, image: nil) } }
        return (library.followed + saved).filter { seen.insert($0.id).inserted }
    }

    // Right away, before the ones picked for them are in.
    static func popular(_ charts: Charts, _ library: Library) -> [LaneSong] {
        let theirs = Set(yours(library).map(\.id)), isNew = Heard.isNew(), pool = charts.pool
        let lesser = pool.filter { !isHit($0) }
        let fresh = lesser.filter { !library.hasSong($0.id) }
        let others = fresh.filter { !theirs.contains($0.artistID ?? "") }
        var waiting = ([others.filter(isNew), fresh.filter(isNew), others, fresh, lesser].first { $0.count >= 16 } ?? pool).shuffled()
        var order: [Song] = []
        while !waiting.isEmpty { order.append(waiting.remove(at: waiting.firstIndex { $0.artist != order.last?.artist } ?? 0)) }
        return order.map { song in LaneSong(song: song, by: charts.known.first { $0.id == song.artistID }, reason: "Under a billion streams, for now") }
    }

    private struct Close { var artist: Artist.Face; var score = 0.0; var like: [(name: String, points: Double)] = [] }
    private static var similar: JSON?

    // Artists close to the listener's, but not among them. One who's close to several of them beats one who's close to only one.
    private static func closest(to yours: [Artist.Face]) async throws -> [Close] {
        if similar == nil { similar = try await Site.fetch(Site.similarArtists) }
        guard let artists = similar?.artists.value as? [String: [String]], let lists = similar?.similar.value as? [String: [String]] else { return [] }
        let known = Array(yours.prefix(20)), skip = Set(yours.map(\.id)), names = Set(yours.map { $0.name.lowercased() })
        var found: [String: Close] = [:]
        for one in known {
            var list = (lists[one.id] ?? []).compactMap { id in artists[id].flatMap { $0.count > 1 ? Artist.Face(id: id, name: $0[0], image: URL(string: "https://i.scdn.co/image/\($0[1])")) : nil } }
            if lists[one.id] == nil { list = ((try? await Site.fetch(Site.address("/api/similar?id=\(one.id)")))?.artists.list ?? []).compactMap { ($0.value as? Entry).flatMap(Artist.Face.init) } }
            for (place, artist) in list.enumerated() where !skip.contains(artist.id) && !names.contains(artist.name.lowercased()) {
                let points = 1 / Double(place + 5)
                found[artist.id, default: Close(artist: artist)].score += points
                found[artist.id]?.like.append((one.name, points))
            }
        }
        var ranked = found.values.sorted { ($0.score, $1.artist.id) > ($1.score, $0.artist.id) }
        for place in ranked.indices { ranked[place].like.sort { $0.points > $1.points } }
        var counts: [String: Int] = [:], spread: [Close] = [], rest: [Close] = []
        for one in ranked { // So one of theirs doesn't fill the list
            counts[one.like[0].name, default: 0] += 1
            if counts[one.like[0].name]! <= 2 { spread.append(one) } else { rest.append(one) }
        }
        return Array((spread + rest).prefix(9))
    }

    static func personal(_ charts: Charts, _ library: Library) async throws -> [LaneSong] {
        let close = try await closest(to: yours(library))
        guard !close.isEmpty else { return [] }
        let found = try await AppleMusic.songs(by: close.map(\.artist), isShuffled: false)
        let kept = Set(library.songs.map { AppleMusic.base($0.name) }), isNew = Heard.isNew(), pool = charts.pool
        let lists = close.shuffled().map { one -> [LaneSong] in
            let theirs = pool.filter { $0.artistID == one.artist.id }
            let hits = Set(theirs.filter(isHit).map { AppleMusic.base($0.name) })
            let own = found.filter { $0.artistID == one.artist.id && !hits.contains(AppleMusic.base($0.name)) }
            let lesser = own.count >= 14 ? Array(own[8..<min(30, own.count)]) : own // Apple lists the biggest first
            var seen = kept
            let once = (theirs.filter { !isHit($0) } + lesser).filter { seen.insert(AppleMusic.base($0.name)).inserted }
            let left = once.filter(isNew)
            let reason = "Because you like \(one.like.prefix(2).map(\.name).joined(separator: " and "))"
            return (left.isEmpty ? once : left).shuffled().prefix(6).map { LaneSong(song: $0, by: one.artist, reason: reason) }
        }
        return (0..<6).flatMap { round in lists.compactMap { $0.indices.contains(round) ? $0[round] : nil } } // The artists take turns
    }
}

struct LanePart: View {
    let charts: Charts
    @State private var songs: [LaneSong] = []
    @State private var at = 0
    @State private var isPersonal = false
    @State private var isUsed = false // Then the songs stay as they are
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if songs.indices.contains(at) { lane(songs[at]) }
        }
        .task(id: Lane.yours(app.library).map(\.id).sorted()) {
            if songs.isEmpty { songs = Lane.popular(charts, app.library) }
            guard !isUsed, !Lane.yours(app.library).isEmpty, let found = try? await Lane.personal(charts, app.library), !found.isEmpty, !isUsed, !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.3)) { (songs, at, isPersonal) = (found, 0, true) }
        }
        // The player may move on by itself, or from its own buttons.
        .onChange(of: player.song?.id) {
            guard isUsed, let next = songs.firstIndex(where: { player.isOn($0.song) }) else { return }
            Heard.remember(songs[next].song)
            withAnimation(.easeOut(duration: 0.3)) { at = next }
        }
    }

    private func play(_ index: Int) {
        isUsed = true
        Heard.remember(songs[at].song) // Also the one they skip from
        Heard.remember(songs[index].song)
        withAnimation(.easeOut(duration: 0.3)) { at = index }
        player.toggle(songs[index].song, in: songs.map(\.song))
    }

    private func lane(_ item: LaneSong) -> some View {
        let song = item.song, isPlaying = player.isOn(song) && player.isPlaying, isKept = app.library.hasSong(song.id)
        return VStack(alignment: .leading, spacing: 0) {
            Rule().padding(.bottom, 22)
            Text(isPersonal ? "IN YOUR LANE:" : "NEW TO YOU:").padding(.bottom, 14).accessibilityAddTraits(.isHeader)
            Button { play(at) } label: { Picture(url: song.image?.cover(.large)).aspectRatio(1, contentMode: .fit).id(song.id).transition(.opacity) }
                .buttonStyle(Pressed()).accessibilityLabel("\(isPlaying ? "Pause" : "Play") \(song.name) by \(song.artist)")
            Text(song.name.uppercased()).headline(30).lineLimit(2).minimumScaleFactor(0.7).padding(.top, 16)
            Group {
                if let id = song.artistID { Button { app.show(.artist(ArtistRef(id: id, name: song.artist))) } label: { RainbowText(song.artist) }.buttonStyle(Pressed()) } else { RainbowText(song.artist) }
            }
            .lineLimit(1).padding(.top, 5)
            if let streams = song.streams { Text("\(streams.full) streams").foregroundStyle(.streams).padding(.top, 8) }
            Text(item.reason).font(.mono(14, light: true)).foregroundStyle(.soft).padding(.top, 4)
            Flow(gap: 8) {
                Button { play(at) } label: { PillLabel(isPlaying ? "pause" : "play", isPlaying ? .pause : .play, isFirst: true) }.buttonStyle(Pill(isOn: true))
                Button { isKept ? app.library.remove(song.id) : app.library.add(song) } label: { IconView(isKept ? .check : .add, size: 14) }.buttonStyle(Pill()).sensoryFeedback(.success, trigger: isKept).accessibilityLabel(isKept ? "Remove from your songs" : "Add to your songs")
                Button { play((at + 1) % songs.count) } label: { Text("next") }.buttonStyle(Pill())
                if let by = item.by { Button { app.library.toggleFollow(by) } label: { Text(app.library.isFollowing(by.id) ? "following" : "follow") }.buttonStyle(Pill()) }
            }
            .padding(.top, 16)
            Text("UP NEXT:").padding(.top, 24).padding(.bottom, 6)
            ForEach(Array(1...min(4, max(1, songs.count - 1))), id: \.self) { step in
                let index = (at + step) % songs.count, next = songs[index].song
                Button { play(index) } label: {
                    HStack(spacing: 12) {
                        Picture(url: next.image?.cover(.small)).frame(width: 44, height: 44)
                        VStack(alignment: .leading, spacing: 1) {
                            Text(next.name)
                            Text(next.artist).font(.mono(16, light: true)).foregroundStyle(.soft)
                        }
                        .lineLimit(1)
                        Spacer(minLength: 0)
                    }
                    .padding(.vertical, 5).contentShape(.rect)
                }
                .buttonStyle(Pressed()).contextMenu { SongMenu(song: next) }
            }
            if Lane.yours(app.library).isEmpty { link("pick artists to find more like them") { app.choose(.you) } }
            link("read someone's vibe from three artists") { app.show(.web("/vibe")) }
        }
        .padding(.horizontal, 16)
    }

    private func link(_ text: String, action: @escaping () -> Void) -> some View {
        Button(action: action) { HStack(spacing: 8) { Text(text).font(.mono(14)); IconView(.arrow, size: 10, weight: 1.2) }.padding(.vertical, 8).contentShape(.rect) }.buttonStyle(Pressed()).padding(.top, 6)
    }
}
