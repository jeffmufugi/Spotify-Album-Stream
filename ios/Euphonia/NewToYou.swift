import SwiftUI

// Smaller artists for people who like a big one, from the site's newtoyou.json (see meetArtists.js there).
struct NewArtists {
    struct Star: Identifiable, Hashable { // A big artist, to start from
        var id: String
        var name: String
        var image: URL?
        var like: [String] // The smaller ones, the closest first
        var near: Set<String> // Everyone close to them
    }
    struct Smaller { var artist: Artist.Face; var song: Song; var year: Int? }
    struct Pick: Hashable { var star: Star; var id: String }

    var stars: [Star]
    var artists: [String: Smaller]

    private static let fitting = 4 // That fit the listener, in every strip
    private static let alike = 3 // Artists two big ones have in common, to count as close

    // The listener's own, then the ones closest to those, then the ones close to these, and then a mix, where the next one is as
    // unlike the last few as it gets. After a shuffle, the ones just shown make way for others, but for a few that fit.
    func line(for mine: Set<String>, shown: [String] = []) -> [Star] {
        let mixed = stars.shuffled()
        func closeness(_ star: Star) -> Int { star.near.intersection(mine).count }
        var line = mixed.filter { mine.contains($0.id) } + mixed.filter { !mine.contains($0.id) && closeness($0) > 0 }.sorted { closeness($0) > closeness($1) }
        let around = Set(line.flatMap { [$0.id] + $0.near })
        func common(_ star: Star) -> Int { star.near.intersection(around).count }
        line += mixed.filter { !line.contains($0) && common($0) >= Self.alike }.sorted { common($0) > common($1) }
        let fits = Set(line.map(\.id))
        var rest = mixed.filter { !fits.contains($0.id) }
        while !rest.isEmpty {
            let last = line.suffix(4)
            let shared = rest.map { star in last.filter { $0.near.contains(star.id) || !$0.near.isDisjoint(with: star.near) }.count }
            line.append(rest.remove(at: shared.firstIndex(of: shared.min()!)!))
        }
        guard !shown.isEmpty else { return line }
        let fresh = line.filter { !shown.contains($0.id) }
        let again = line.filter { shown.contains($0.id) && fits.contains($0.id) }.prefix(max(0, Self.fitting - fresh.filter { fits.contains($0.id) }.count))
        let first = again + fresh
        return first + line.filter { !first.contains($0) }
    }

    // The closest one they haven't met. One that's close to more of their artists, or to one they kept, comes sooner.
    private func pick(for star: Star, loved: Set<String>, met: Set<String>) -> String? {
        func score(_ id: String) -> Double {
            let others = stars.filter { $0.id != star.id && $0.like.contains(id) }
            let near = ([star] + others).filter { !loved.isDisjoint(with: $0.like) }.count
            return 1 / Double((star.like.firstIndex(of: id) ?? 0) + 5) + Double(others.filter { loved.contains($0.id) }.count) * 0.15 + Double(near) * 0.05
        }
        return star.like.filter { artists[$0] != nil && !loved.contains($0) && !met.contains($0) }.max { score($0) < score($1) }
    }

    // From the same star, or else from the one after. Nil when there's nobody left.
    func next(from id: String?, in line: [Star], loved: Set<String>, met: Set<String>) -> Pick? {
        let at = line.firstIndex { $0.id == id } ?? 0
        for star in line[at...] + line[..<at] { if let id = pick(for: star, loved: loved, met: met) { return Pick(star: star, id: id) } }
        return nil
    }

    // The big ones who still lead to someone new
    func open(_ line: [Star], loved: Set<String>, met: Set<String>) -> [Star] { line.filter { pick(for: $0, loved: loved, met: met) != nil } }

    // The one they're on, and another of the listener's own who leads here too. Nobody they haven't picked.
    func liked(_ pick: Pick, loved: Set<String>) -> String {
        let other = loved.contains(pick.star.id) ? stars.first { $0.id != pick.star.id && loved.contains($0.id) && $0.like.contains(pick.id) } : nil
        return [pick.star.name, other?.name].compactMap { $0 }.joined(separator: " and ")
    }
}

extension Library {
    // Whose songs the listener keeps already
    var loved: Set<String> { Set(followed.map(\.id) + songs.compactMap(\.artistID)) }
}

// Slide to a big artist, and meet a smaller one. Right keeps the song, which asks for a rating, and left goes on to the next.
struct NewToYouPart: View {
    private static let first = 14, most = 400
    @State private var found: NewArtists?
    @State private var line: [NewArtists.Star] = []
    @State private var now: NewArtists.Pick?
    @State private var isUsed = false // Then the line stays as it is
    @State private var turn = 0 // Goes up with each shuffle
    @State private var met = UserDefaults.standard.stringArray(forKey: "newToYouMet") ?? [] // Stays on this phone
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player

    var body: some View {
        Part(big: "New to you", note: "Slide to someone you like. Meet someone smaller.") {
            if let found, let now, let one = found.artists[now.id] {
                meet(found, now, one)
            } else if !line.isEmpty {
                VStack(alignment: .leading, spacing: 14) {
                    Text("You've met everyone here.")
                    Button("start over") { met = []; keepMet(); go(nil) }.buttonStyle(Pill())
                }
                .padding(.horizontal, 16)
            } else {
                Waiting().frame(height: 680, alignment: .topLeading)
            }
        }
        .overlay(alignment: .topTrailing) {
            if now != nil {
                Button(action: shuffle) {
                    HStack(spacing: 8) { IconView(.shuffle, size: 16).rotationEffect(.degrees(Double(turn) * 180)); Text("shuffle").font(.mono(14)) }.frame(height: 44).padding(.horizontal, 16).contentShape(.rect)
                }
                .buttonStyle(Pressed()).padding(.top, 15).accessibilityLabel("Show other artists")
            }
        }
        .sensoryFeedback(.impact, trigger: turn)
        .task { if found == nil { found = await Site.fetchNewArtists() } }
        .task(id: now?.id) { await follow() }
        .task(id: "\(turn)\(line.first?.id ?? "")") { // So a quick slide shows every face
            guard let found else { return }
            for star in line where !Task.isCancelled {
                if let next = found.next(from: star.id, in: line, loved: app.library.loved, met: Set(met)) { _ = await Pictures.load(found.artists[next.id]?.artist.image) }
            }
        }
        .task(id: "\(found == nil)\(app.library.loved.sorted())") {
            guard let found, !isUsed else { return }
            line = found.line(for: app.library.loved)
            go(nil)
        }
    }

    // MARK: Moving on

    private func go(_ star: String?, isSliding: Bool = false) {
        guard let next = found?.next(from: star, in: line, loved: app.library.loved, met: Set(met)) else { return now = nil }
        withAnimation(isSliding ? nil : .snappy(duration: 0.45)) { now = next } // A slide is a clean cut from one to the next
    }

    // When one of these was playing, the music comes along.
    private func follow() async {
        guard let found, let song = now.flatMap({ found.artists[$0.id]?.song }), player.isPlaying, !player.isOn(song), found.artists.values.contains(where: { player.isOn($0.song) }) else { return }
        guard (try? await Task.sleep(for: .seconds(0.35))) != nil else { return } // Not for each one they slide past
        if player.isPlaying, !player.isOn(song) { player.toggle(song, in: [song]) }
    }

    private func move() {
        guard let now else { return }
        isUsed = true
        met = (met.filter { $0 != now.id } + [now.id]).suffix(Self.most)
        keepMet()
        go(now.star.id)
    }

    private func keepMet() { UserDefaults.standard.set(met, forKey: "newToYouMet") }

    private func shuffle() {
        guard let found else { return }
        isUsed = true
        line = found.line(for: app.library.loved, shown: line.prefix(Self.first).map(\.id))
        withAnimation(.snappy(duration: 0.45)) { turn += 1 }
        go(nil)
    }

    private func keep(_ song: Song) {
        isUsed = true
        if !app.library.hasSong(song.id) { app.library.add(song) }
    }

    // MARK: The smaller artist

    private func meet(_ found: NewArtists, _ now: NewArtists.Pick, _ one: NewArtists.Smaller) -> some View {
        let song = one.song, isKept = app.library.hasSong(song.id)
        let after = found.next(from: now.star.id, in: line, loved: app.library.loved, met: Set(met + [now.id])).flatMap { found.artists[$0.id]?.artist.image }
        return VStack(alignment: .leading, spacing: 0) {
            MeetCard(one: one, next: after, isKept: isKept, isPlaying: player.isOn(song) && player.isPlaying) {
                isUsed = true
                player.toggle(song, in: [song])
            } keep: { keep(song) } move: { move() }
                .id(now.id) // Each one starts afresh
                .padding(.horizontal, 16)
            SongLine(song: song).padding(.horizontal, 16)
            slider(found, now).padding(.top, 10)
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: 0) {
                    Text("You like \(found.liked(now, loved: app.library.loved))?").font(.inter(24)).tracking(-0.8).foregroundStyle(.soft).lineLimit(1).minimumScaleFactor(0.6)
                    Button { app.show(.artist(one.artist.ref)) } label: { Text("Hear \(one.artist.name).").font(.inter(34)).tracking(-1.3).lineLimit(1).minimumScaleFactor(0.5).contentShape(.rect) }
                        .buttonStyle(Pressed()).accessibilityHint("Opens their page")
                }
                .id(now).transition(.opacity)
                .padding(.top, 12)
                HStack(spacing: 8) {
                    AddButton(song: song) { isUsed = true }
                    Button(action: move) { PillLabel(isKept ? "who's next" : "not for me", .right) }.buttonStyle(Pill())
                }
                .padding(.top, 12)
                RateSong(song: song, isWanted: isKept).id(song.id).padding(.top, 10)
                Text("By Spotify's “Fans also like”.").font(.mono(13, light: true)).foregroundStyle(.soft).padding(.top, 10)
            }
            .padding(.horizontal, 16)
        }
        .sensoryFeedback(.selection, trigger: now.star.id)
    }

    // Through the big ones, by name
    @ViewBuilder private func slider(_ found: NewArtists, _ now: NewArtists.Pick) -> some View {
        let open = found.open(line, loved: app.library.loved, met: Set(met)), stars = open.contains(now.star) ? open : [now.star] + open
        if stars.count > 1 {
            Ruler(values: Array(1...stars.count), value: (stars.firstIndex(of: now.star) ?? 0) + 1, name: "An artist you like", loops: true, label: { stars.indices.contains($0 - 1) ? stars[$0 - 1].name : "" }) {
                isUsed = true
                if stars.indices.contains($0 - 1) { go(stars[$0 - 1].id, isSliding: true) }
            }
            .id("\(turn) \(stars.count)") // A shuffled line starts from its first
        }
    }
}

// The photo to tap and swipe, with the next one under it. It follows the finger, so it keeps to itself.
private struct MeetCard: View {
    let one: NewArtists.Smaller
    let next: URL?
    let isKept: Bool
    let isPlaying: Bool
    let play: () -> Void
    let keep: () -> Void
    let move: () -> Void
    @State private var drag: CGFloat = 0
    @State private var isLeaving = false
    @Environment(\.accessibilityReduceMotion) private var isStill

    private static let far: CGFloat = 90 // How far it's dragged to count
    private static let quick: CGFloat = 500 // Or how fast it's flicked, in points per second
    private static let away: CGFloat = 620

    var body: some View {
        let lean = min(1, abs(drag) / Self.far), isSave = drag > 0 && !isKept
        Color.clear.frame(height: 310).frame(maxWidth: .infinity)
            .overlay { if drag != 0 { photo(next) } }
            .overlay {
                photo(one.artist.image)
                    .overlay { LinearGradient(stops: [.init(color: .clear, location: 0.5), .init(color: .black.opacity(0.75), location: 1)], startPoint: .top, endPoint: .bottom) }
                    .overlay(alignment: .bottomLeading) {
                        HStack(spacing: 12) {
                            GlassPlay(isPlaying: isPlaying, size: 44, isMoving: true)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(SongNames.short(one.song.name)).font(.inter(22)).tracking(-0.7).lineLimit(1)
                                Text([one.year.map(String.init), isKept ? "swipe for the next one" : "swipe right to save"].compactMap { $0 }.joined(separator: " · ")).font(.mono(13)).opacity(0.85).lineLimit(1)
                            }
                            .foregroundStyle(.white)
                        }
                        .padding(14)
                    }
                    .overlay {
                        if lean > 0.2 {
                            Text(isSave ? "SAVE" : "NEXT").headline(50).foregroundStyle(.white).padding(.horizontal, 22).padding(.vertical, 8)
                                .background(isSave ? Color.streams : .ink).rotationEffect(.degrees(drag > 0 ? -8 : 8)).opacity(lean)
                        }
                    }
                    .rotationEffect(.degrees(isStill ? 0 : drag / 28), anchor: .bottom)
                    .offset(x: drag)
            }
            .contentShape(.rect)
            .onTapGesture(perform: play)
            .gesture(Swipe { } onMove: { if !isLeaving { drag = $0 } } onEnd: { x, speed in
                guard !isLeaving else { return }
                let counts = abs(x) >= Self.far || (abs(speed) > Self.quick && speed * x > 0)
                if counts, x < 0 || isKept { return leave(x > 0 ? 1 : -1) }
                if counts { keep() } // It comes back, to be rated
                withAnimation(.spring(duration: 0.35, bounce: 0.2)) { drag = 0 }
            })
            .sensoryFeedback(.selection, trigger: lean == 1) { _, isFar in isFar }
            .sensoryFeedback(.success, trigger: isKept) { _, isKept in isKept }
            .accessibilityElement()
            .accessibilityAddTraits(.isButton)
            .accessibilityLabel("\(isPlaying ? "Pause" : "Play") \(one.song.name) by \(one.artist.name)")
    }

    private func photo(_ url: URL?) -> some View {
        Color(white: 0.867).overlay(alignment: .top) { Picture(url: url).aspectRatio(1, contentMode: .fill) }.clipped() // Faces are near the top
    }

    private func leave(_ way: CGFloat) {
        isLeaving = true
        withAnimation(.easeIn(duration: isStill ? 0.01 : 0.22)) { drag = way * Self.away } completion: { move() }
    }
}

// How far the song is, as a line. On its own, so only the line changes as the song plays.
struct SongLine: View {
    let song: Song?
    @Environment(Player.self) private var player
    var body: some View { Rainbow.line.frame(height: 2).scaleEffect(x: song.map(player.isOn) == true ? player.part : 0, anchor: .leading).accessibilityHidden(true) }
}
