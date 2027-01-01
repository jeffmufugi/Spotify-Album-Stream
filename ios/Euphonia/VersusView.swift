import SwiftUI

// Artist against artist, like the site's Versus page. The tab starts with picking them, and a pair shows who leads.
struct VersusView: View {
    var a: ArtistRef?
    var b: ArtistRef?

    var body: some View {
        if let a, let b { Matchup(a: a, b: b) } else { VersusPicker(a: a, b: b) }
    }
}

// MARK: Picking

private struct VersusPicker: View {
    let a: ArtistRef?
    let b: ArtistRef?
    @State private var text = ""
    @State private var found: [Artist.Face] = []
    @State private var foundFor = ""
    @State private var hasFailed = false
    @State private var turn = Turn.now
    @Environment(AppModel.self) private var app

    private static let matchups = [
        (ArtistRef(id: "3TVXtAsR1Inumwj472S9r4", name: "Drake"), ArtistRef(id: "2YZyLoL8N0Wb9xBt1NhZWg", name: "Kendrick Lamar")),
        (ArtistRef(id: "06HL4z0CvFAxyc27GXpf02", name: "Taylor Swift"), ArtistRef(id: "66CXWjxzNUsdJxJ2JdwvnR", name: "Ariana Grande")),
        (ArtistRef(id: "1Xyo4u8uXC1ZmMpatF05PJ", name: "The Weeknd"), ArtistRef(id: "0du5cEVh5yTK9QJze8zA0C", name: "Bruno Mars")),
        (ArtistRef(id: "6qqNVTkY8uBg9cP3Jd7DAH", name: "Billie Eilish"), ArtistRef(id: "1McMsnEElThX1knmY4oliG", name: "Olivia Rodrigo")),
    ]

    private var taken: ArtistRef? { a ?? b }
    private var query: String { text.trimmingCharacters(in: .whitespaces).lowercased() }
    private func route(_ face: ArtistRef) -> Route { b == nil ? .versus(a ?? face, a == nil ? nil : face) : .versus(face, b) }

    var body: some View {
        ScrollViewReader { page in
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    Text((taken.map { "\($0.name ?? "This artist") vs who?" } ?? "Versus: pick the first artist").uppercased()).padding(.top, 16).id("top")
                    SearchField(text: $text, asks: 0, hint: "ARTIST", label: "Search artists")
                }
                .padding(.horizontal, 16)
                if query.isEmpty { start } else { results }
                PageEnd()
            }
            .scrollDismissesKeyboard(.immediately)
            .page()
            .onChange(of: app.tops[.versus]) { withAnimation { page.scrollTo("top", anchor: .top) } }
        }
        .toolbarVisibility(taken == nil ? .hidden : .visible, for: .navigationBar)
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { turn = Turn.now }
        .task(id: query) { await search() }
    }

    @ViewBuilder private var results: some View {
        let shown = found.filter { $0.id != taken?.id }
        VStack(alignment: .leading, spacing: 14) {
            Text("RESULTS:").padding(.top, 22)
            if foundFor == query, !shown.isEmpty {
                LazyVGrid(columns: [GridItem(.flexible(), spacing: 14), GridItem(.flexible(), spacing: 14)], alignment: .leading, spacing: 24) {
                    ForEach(shown) { FaceCard(face: $0, route: route($0.ref)) }
                }
            } else {
                Text(hasFailed ? "Search isn't working right now. Please try again later." : query.count < 2 ? "Keep typing…" : foundFor == query ? "No artists found." : "Searching…")
                if hasFailed { Button("try again") { Task { await search() } }.buttonStyle(Pill()) }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 16)
    }

    private var start: some View {
        var seen = Set<String>()
        let trending = (app.charts?.trending ?? []).compactMap { album in album.artistID.map { ArtistRef(id: $0, name: album.artist) } }.filter { seen.insert($0.id).inserted && $0.id != taken?.id }
        return VStack(alignment: .leading, spacing: 30) {
            VStack(alignment: .leading, spacing: 14) {
                Text("TRENDING ARTISTS:")
                Flow { ForEach(Turn.rotate(trending, turn), id: \.id) { artist in NavigationLink(artist.name ?? "", value: route(artist)).buttonStyle(Pill()) } }
            }
            .padding(.horizontal, 16)
            .section("Artists")
            if taken == nil {
                Part(title: "Or jump into one") {
                    VStack(alignment: .leading, spacing: 0) {
                        ForEach(Turn.rotate(Self.matchups, turn), id: \.0.id) { first, second in
                            NavigationLink(value: Route.versus(first, second)) {
                                Text(versus(first.name ?? "", second.name ?? "")).headline(27).lineLimit(1).minimumScaleFactor(0.6)
                                    .frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 13).contentShape(.rect)
                            }
                            .buttonStyle(Pressed())
                            Rule()
                        }
                    }
                    .padding(.horizontal, 16)
                }.section("Matchups")
            }
        }
        .padding(.top, 22)
    }

    private func search() async {
        hasFailed = false
        let query = query
        guard query.count > 1, query != foundFor else { return }
        try? await Task.sleep(for: .seconds(0.3))
        guard !Task.isCancelled else { return }
        do {
            let answer = try await Site.search(query).artists
            if !Task.isCancelled { withAnimation(.easeOut(duration: 0.25)) { (found, foundFor) = (answer, query) } }
        } catch { if !Task.isCancelled { hasFailed = true } }
    }
}

// "DRAKE VS KENDRICK LAMAR", with the rainbow in the middle
private func versus(_ a: String, _ b: String) -> AttributedString {
    var letters = AttributedString()
    for (letter, color) in [("V", Rainbow.colors[0]), ("S", Rainbow.colors[2])] {
        var part = AttributedString(letter)
        part.foregroundColor = color
        letters += part
    }
    return AttributedString("\(a.uppercased()) ") + letters + AttributedString(" \(b.uppercased())")
}

// MARK: The matchup

private struct Matchup: View {
    let a: ArtistRef
    let b: ArtistRef
    @State private var pair: [Artist]?
    @State private var colors: ArtColors?
    @State private var shown = 0 // How many rows have counted up
    @State private var hasFailed = false
    @Environment(AppModel.self) private var app

    // `score` decides who wins a row; higher is better. Rows either artist lacks are left out.
    private struct Stat: Identifiable {
        var id: String
        var score: (Artist) -> Int
        var canBeZero = false
        var isRank = false
        var note: ((Artist) -> String)?
    }
    private static let stats = [
        Stat(id: "Monthly listeners", score: { $0.listeners ?? 0 }),
        Stat(id: "Followers", score: { $0.followers ?? 0 }),
        Stat(id: "World rank", score: { -($0.rank ?? 0) }, isRank: true),
        Stat(id: "Top 10 songs combined", score: { $0.songs.reduce(0) { $0 + ($1.streams ?? 0) } }),
        Stat(id: "Biggest top song", score: { $0.songs.first?.streams ?? 0 }, note: { ($0.songs.first?.name ?? "").replacing(#/ [(\[](feat|ft|with)\b.*/#.ignoresCase(), with: "") }),
        Stat(id: "Top songs over 1 billion", score: { $0.songs.count { ($0.streams ?? 0) >= 1_000_000_000 } }, canBeZero: true),
    ]

    var body: some View {
        ScrollView {
            if let pair { board(pair) } else if hasFailed {
                Problem(text: "Couldn't load this matchup") { Task { await load() } }.padding(.top, 20)
            } else { Waiting().padding(.top, 20) }
        }
        .page()
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { ShareLink(item: link) { IconView(.share, size: 17) }.accessibilityLabel("Share this matchup") } }
        .task { if pair == nil { await load() } }
    }

    private var link: URL { Site.address("/vs?a=\(a.id)&b=\(b.id)") }

    private func board(_ pair: [Artist]) -> some View {
        let rows = Self.stats.filter { stat in stat.canBeZero || pair.allSatisfy { stat.score($0) != 0 } }
        let wins = [rows.count { $0.score(pair[0]) > $0.score(pair[1]) }, rows.count { $0.score(pair[0]) < $0.score(pair[1]) }]
        let verdict = wins[0] == wins[1] ? "Tied, \(wins[0]) each" : "\(pair[wins[0] > wins[1] ? 0 : 1].name) leads \(wins.max()!) to \(wins.min()!)"
        let title = versus(pair[0].name, pair[1].name)
        return VStack(alignment: .leading, spacing: 0) {
            Text(verdict.uppercased()).padding(.horizontal, 16).id("top")
            Text(title).headline(title.characters.count > 26 ? 34 : 42).lineLimit(3).minimumScaleFactor(0.7).padding(.horizontal, 16).padding(.top, 6).padding(.bottom, 20)
            HStack(alignment: .top, spacing: 0) {
                side(pair[0], change: .versus(nil, b), alignment: .leading)
                side(pair[1], change: .versus(a, nil), alignment: .trailing)
            }
            VStack(spacing: 0) {
                ForEach(Array(rows.enumerated()), id: \.element.id) { place, stat in
                    if place > 0 { Rule() }
                    row(stat, pair, isShown: place < shown)
                }
            }
            .padding(.horizontal, 16).padding(.top, 10).section("Stats")
            Flow {
                ShareLink(item: link) { PillLabel("share this matchup", .share, isFirst: true) }.buttonStyle(Pill(isOn: true))
                Button { app.startVersus() } label: { PillLabel("new matchup", .arrow) }.buttonStyle(Pill())
            }
            .padding(.horizontal, 16).padding(.top, 16).padding(.bottom, 32)
            ForEach(pair, id: \.ref) { artist in
                Part(title: "\(artist.name)'s top songs") { SongList(songs: Array(artist.songs.prefix(5)), isOnArtist: true) }.section(artist.name).padding(.bottom, 26)
            }
            Text("Numbers from Spotify · 30-second previews from Apple Music").font(.mono(14, light: true)).foregroundStyle(.soft).padding(.horizontal, 16)
            if pair.allSatisfy({ !$0.cities.isEmpty }) {
                VStack(spacing: 26) { ForEach(pair, id: \.ref) { artist in Part(title: "\(artist.name), most listeners in") { Cities(cities: artist.cities) } } }.padding(.top, 26).section("Cities")
            }
            PageEnd().padding(.top, 16)
        }
        .background(alignment: .top) { Glow(colors: colors).padding(.top, -130) }
        .task {
            for row in 1...max(1, rows.count) {
                try? await Task.sleep(for: .seconds(0.12))
                withAnimation(.easeOut(duration: 0.7)) { shown = row }
            }
        }
    }

    private func side(_ artist: Artist, change: Route, alignment: HorizontalAlignment) -> some View {
        VStack(alignment: alignment, spacing: 0) {
            NavigationLink(value: Route.artist(ArtistRef(id: artist.ref.id, name: artist.name))) { Picture(url: artist.image).aspectRatio(1, contentMode: .fit) }.accessibilityLabel(artist.name)
            NavigationLink(value: change) { Text("change artist").font(.mono(15)).underline().padding(.vertical, 12).contentShape(.rect) }.padding(.horizontal, 16).accessibilityLabel("Change \(artist.name)")
        }
        .buttonStyle(Pressed())
    }

    private func row(_ stat: Stat, _ pair: [Artist], isShown: Bool) -> some View {
        let scores = pair.map(stat.score)
        return VStack(spacing: 6) {
            Text(stat.id.uppercased()).font(.mono(13)).foregroundStyle(.soft)
            HStack(alignment: .top, spacing: 12) {
                ForEach(0..<2, id: \.self) { side in
                    VStack(alignment: side == 0 ? .leading : .trailing, spacing: 3) {
                        Text(stat.isRank ? "#\(-scores[side])" : (isShown ? scores[side] : 0).full).font(.inter(23).monospacedDigit()).tracking(-0.9)
                            .contentTransition(.numericText()).lineLimit(1).minimumScaleFactor(0.6)
                            .foregroundStyle(scores[side] > scores[1 - side] ? .streams : .ink)
                        if let note = stat.note { Text(note(pair[side])).font(.mono(14, light: true)).foregroundStyle(.soft).lineLimit(2).multilineTextAlignment(side == 0 ? .leading : .trailing) }
                    }
                    .frame(maxWidth: .infinity, alignment: side == 0 ? .leading : .trailing)
                }
            }
        }
        .padding(.vertical, 15)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(stat.id): " + (0..<2).map { "\(pair[$0].name) \(abs(scores[$0]).full)" }.joined(separator: ", "))
    }

    private func load() async {
        hasFailed = false
        do {
            async let first = Site.fetchArtist(a)
            async let second = Site.fetchArtist(b)
            var found = try await [first, second]
            withAnimation { pair = found }
            let images = found.map(\.image)
            async let left = ArtColors.read(images[0])
            async let right = ArtColors.read(images[1])
            // Each artist's side glows in the colors of their photo.
            if let left = await left, let right = await right { withAnimation(.easeOut(duration: 0.8)) { colors = ArtColors(first: left.first, second: right.first) } }
            for side in 0..<2 {
                if let songs = try? await AppleMusic.addPreviews(to: Array(found[side].songs.prefix(5)), by: found[side].name) { found[side].songs.replaceSubrange(0..<songs.count, with: songs) }
                pair = found
            }
        } catch { if !Task.isCancelled { hasFailed = pair == nil } }
    }
}

struct Cities: View {
    let cities: [Artist.City]
    var body: some View {
        VStack(spacing: 0) {
            ForEach(cities) { city in
                HStack { Text(city.name); Spacer(); Text(city.listeners.full).foregroundStyle(.streams) }.padding(.vertical, 8).accessibilityElement(children: .combine)
            }
        }
        .padding(.horizontal, 16)
    }
}
