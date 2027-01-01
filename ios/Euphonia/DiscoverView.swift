import SwiftUI

struct DiscoverView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        ScrollViewReader { page in
            ScrollView {
                if let charts = app.charts {
                    VStack(alignment: .leading, spacing: 26) {
                        Hero(charts: charts).id("top")
                        YearPart().section("Your year")
                        LanePart(charts: charts).section("Your lane")
                        if charts.comebacks.count >= 3 { ComebacksPart(songs: charts.comebacks).section("Comebacks") }
                        if !charts.nextShows.isEmpty { TourPart(shows: charts.nextShows).section("Tour") }
                        ReleasesPart(charts: charts).section("New")
                        ChartsPart(charts: charts).section("Charts")
                        PageEnd()
                    }
                } else if app.hasFailed {
                    Problem(text: "Can't reach Euphonia") { Task { await app.loadCharts(isForced: true) } }.padding(.top, 120)
                } else {
                    Waiting().padding(.top, 100)
                }
            }
            .page(cover: 390)
            .ignoresSafeArea(edges: .top)
            .refreshable { await app.loadCharts(isForced: true) }
            .onChange(of: app.tops[.discover]) { withAnimation { page.scrollTo("top", anchor: .top) } }
        }
        .toolbarVisibility(.hidden, for: .navigationBar)
    }
}

// The trending albums, or the latest day's top songs, from number one down, each with its whole cover. A finger flicks through
// them, cover and words at once. It moves on every ten seconds by itself, unless a song plays or a finger was on it.
private struct Hero: View {
    enum Kind { case albums, global, us }
    struct Item: Identifiable {
        var id: String
        var album: Album?
        var song: Song?
        var plays: Int?
        var move: Move?
        var image: URL? { album?.image ?? song?.image }
        var name: String { album?.name ?? song?.name ?? "" }
        var artist: String { album?.artist ?? song?.artist ?? "" }
        var artistID: String? { album?.artistID ?? song?.artistID }
    }

    let charts: Charts
    @State private var kind = Kind.albums
    @State private var days: [String: Site.Day]?
    @State private var hasFailed = false
    @State private var tracks: [String: [Song]] = [:] // The albums' songs, for what their numbers mean
    @State private var current: String?
    @State private var region = Kind.global // Where the songs are popular, kept while the albums show
    @State private var isHeld = false
    @State private var isSwiping = false
    @Namespace private var line
    @State private var progress = 0.0
    @State private var isSeen = true
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player
    @Environment(\.accessibilityReduceMotion) private var isStill

    private var items: [Item] {
        switch kind {
        case .albums: charts.trending.map { Item(id: $0.id, album: $0, song: $0.song, move: charts.albumMoves[$0.id]) }
        case .global: songs("global")
        case .us: songs("us")
        }
    }

    private func songs(_ place: String) -> [Item] {
        (days?[place]?.songs ?? []).map { song, plays in
            var song = song
            let known = charts.songs.first { $0.id == song.id }
            song.albumID = song.albumID ?? known?.albumID
            song.streams = song.streams ?? known?.streams
            return Item(id: song.id, song: song, plays: plays)
        }
    }

    var body: some View {
        let items = items
        let index = items.firstIndex { $0.id == current } ?? 0
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                cover(items, index)
                picker.padding(.horizontal, 16).padding(.top, 4).padding(.bottom, 6)
                if items.indices.contains(index) { words(items[index], rank: index + 1, all: items) }
            }
            .modifier(Flick(ids: items.map(\.id), current: items.indices.contains(index) ? items[index].id : nil, isSwiping: $isSwiping) { isHeld = true; current = $0 })
            if items.indices.contains(index) {
                next(items, after: index)
            } else if hasFailed {
                Problem(text: "Couldn't load these") { Task { await load() } }
            } else {
                Waiting().frame(height: 330, alignment: .topLeading)
            }
        }
        .task(id: kind) {
            current = nil
            if kind != .albums, days == nil { await load() }
        }
        .task(id: "\(current ?? "")\(kind)\(isWaiting)") { await advance(items, from: index) }
        .task(id: "\(current ?? "")\(kind)\(items.count)") { await getReady(items, around: index) }
        .task(id: "\(current ?? "")\(kind)\(items.count)count") { await count(items, from: index) }
        .onScrollVisibilityChange(threshold: 0.25) { isSeen = $0 }
    }

    private var isWaiting: Bool { isHeld || player.isPlaying || !isSeen || isStill || app.tab != .discover || app.routes[.discover]?.isEmpty == false }

    private func advance(_ items: [Item], from index: Int) async {
        withAnimation(.linear(duration: 0.2)) { progress = 0 }
        guard !isWaiting, items.count > 1 else { return }
        try? await Task.sleep(for: .seconds(0.25))
        guard !Task.isCancelled else { return }
        withAnimation(.linear(duration: 10)) { progress = 1 }
        try? await Task.sleep(for: .seconds(5))
        let next = items[(index + 1) % items.count]
        _ = await Pictures.load(next.image?.cover(.hero))
        try? await Task.sleep(for: .seconds(5))
        if !Task.isCancelled { withAnimation(.easeInOut(duration: 0.8)) { current = next.id } }
    }

    private func cover(_ items: [Item], _ index: Int) -> some View {
        ZStack {
            Color(white: 0.867)
            if items.indices.contains(index) {
                let item = items[index]
                Button { open(item) } label: { Picture(url: item.image?.cover(.hero), first: item.image?.cover(.large)) }
                    .buttonStyle(.plain)
                    .id(item.id).transition(.opacity)
                    .accessibilityLabel("\(item.name) by \(item.artist)")
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .overlay(alignment: .bottom) { Place(count: items.count, index: index) }
    }

    // The covers a flick away
    private func getReady(_ items: [Item], around index: Int) async {
        guard !items.isEmpty else { return }
        for step in [1, -1, 2, -2] where !Task.isCancelled { _ = await Pictures.load(items[(index + step + items.count * 2) % items.count].image?.cover(.large)) }
    }

    // Albums or songs, and where the songs are popular. The menu's line slides under the one that's picked.
    private var picker: some View {
        HStack(spacing: 18) {
            kindButton("Albums", isOn: kind == .albums) { kind = .albums }
            kindButton("Songs", isOn: kind != .albums) { kind = region }
            Spacer()
            if kind != .albums {
                HStack(spacing: 0) {
                    regionButton("Global", .global)
                    regionButton("US", .us)
                }
                .padding(.trailing, -8)
                .transition(.opacity.combined(with: .offset(x: 8)))
            }
        }
        .frame(height: 44)
        .background(alignment: .bottom) { Rule() }
        .buttonStyle(Pressed())
        .sensoryFeedback(.selection, trigger: kind)
    }

    private func kindButton(_ name: String, isOn: Bool, pick: @escaping () -> Void) -> some View {
        Button { withAnimation(.snappy(duration: 0.4), pick) } label: {
            Text(name).font(.mono(15, light: !isOn)).foregroundStyle(isOn ? Color.ink : .soft)
                .frame(height: 44)
                .overlay(alignment: .bottom) { if isOn { Rainbow.line.frame(height: 1).matchedGeometryEffect(id: "line", in: line) } }
                .contentShape(.rect.inset(by: -8))
        }
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }

    private func regionButton(_ name: String, _ spot: Kind) -> some View {
        Button { withAnimation(.easeOut(duration: 0.25)) { (region, kind) = (spot, spot) } } label: {
            Text(name).font(.mono(15, light: kind != spot)).foregroundStyle(kind == spot ? Color.ink : .soft)
                .padding(.horizontal, 8).frame(height: 44).contentShape(.rect)
        }
        .accessibilityAddTraits(kind == spot ? .isSelected : [])
    }

    private func album(_ item: Item) -> Album? {
        item.album ?? item.song.flatMap { song in song.albumID.map { app.known($0) ?? Album(id: $0, name: "", artist: song.artist, artistID: song.artistID, image: song.image) } }
    }
    private func open(_ item: Item) { if !isSwiping, let album = album(item) { app.show(.album(album)) } }

    private func words(_ item: Item, rank: Int, all: [Item]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 8) {
                Text("TRENDING #\(rank)")
                if let move = item.move { MoveMark(move: move) }
            }
            Text(kind == .albums ? "Most streamed new albums worldwide" : "Most streamed songs \(kind == .us ? "in the US" : "worldwide")").font(.mono(14, light: true)).foregroundStyle(.soft).padding(.top, 2)
            Text(item.name.uppercased()).headline(item.name.count > 34 ? 28 : 36).lineLimit(2).minimumScaleFactor(0.6)
                .frame(height: 78, alignment: .leading)
                .padding(.top, 6)
            Group {
                if let id = item.artistID {
                    Button { if !isSwiping { app.show(.artist(ArtistRef(id: id, name: item.artist))) } } label: { RainbowText(item.artist) }.buttonStyle(Pressed())
                } else {
                    RainbowText(item.artist)
                }
            }
            .lineLimit(1).padding(.top, 6)
            Rule().padding(.vertical, 14)
            Text(item.plays == nil ? "TOTAL STREAMS:" : "STREAMS IN ONE DAY\(day):")
            let counted = tracks[item.id].map { $0.reduce(0) { $0 + ($1.streams ?? 0) } }
            let streams = item.plays ?? counted ?? item.album?.streams ?? 0
            Text(streams.full).figure(38).contentTransition(.numericText(value: Double(streams))).lineLimit(1).minimumScaleFactor(0.7)
                .animation(.snappy(duration: 0.45), value: streams) // Rolls during a flick too
            HStack(spacing: 0) {
                Text("Spotify streams").font(.mono(13, light: true))
                if item.plays == nil, let daily = app.daily[item.id] { Text(" · +\(daily.full) in the past day").font(.mono(13)) }
            }
            .foregroundStyle(.soft).lineLimit(1).minimumScaleFactor(0.8)
            // Always takes the same room, so nothing below moves between slides
            Text(meaning(item, rank - 1) ?? " ").font(.mono(15)).lineSpacing(3).lineLimit(4, reservesSpace: true).minimumScaleFactor(0.8).padding(.top, 8)
            HStack(spacing: 8) {
                if let song = item.song {
                    let isPlaying = player.isOn(song) && player.isPlaying
                    Button { if !isSwiping { player.toggle(song, in: all.compactMap(\.song)) } } label: { PillLabel(isPlaying ? "pause" : "play", isPlaying ? .pause : .play, isFirst: true) }.buttonStyle(Pill(isOn: true))
                }
                if album(item) != nil {
                    Button { open(item) } label: { PillLabel(item.plays == nil ? "see the streams" : "see the album", .arrow) }.buttonStyle(Pill())
                }
                if let album = item.album { SaveButton(album: album, isIcon: true) }
            }
            .padding(.top, 16)
        }
        .padding(.horizontal, 16)
        .padding(.top, 8)
        .animation(isSwiping ? nil : .easeOut(duration: 0.35), value: item.id) // A flick is a clean cut
    }

    // What the number means
    private func meaning(_ item: Item, _ index: Int) -> String? {
        if let plays = item.plays { return plays > 0 ? (kind == .us ? InScale.us(index, plays) : InScale.global(index, plays)) : nil }
        return tracks[item.id].flatMap { InScale.album(index, $0.map { ($0.streams ?? 0, $0.ms ?? 0) }, out: item.album?.date) }
    }

    // The songs of the album that's up, and of the next one
    private func count(_ items: [Item], from index: Int) async {
        guard kind == .albums, !items.isEmpty else { return }
        for item in [items[index], items[(index + 1) % items.count]] where tracks[item.id] == nil {
            guard let album = item.album, let songs = try? await Site.fetchTracks(album) else { continue }
            tracks[item.id] = songs
        }
    }

    private var day: String {
        guard let date = days?[kind == .us ? "us" : "global"]?.date else { return "" }
        return ", " + date.formatted(Date.FormatStyle(timeZone: .gmt).month(.abbreviated).day()).uppercased()
    }

    private func next(_ items: [Item], after index: Int) -> some View {
        let rest = Array(items[(index + 1)...] + items[..<index])
        return VStack(alignment: .leading, spacing: 0) {
            Rainbow.line.frame(height: 2).scaleEffect(x: progress, anchor: .leading).padding(.horizontal, 16)
            HStack {
                Text("UP NEXT:")
                Spacer()
                Button { isHeld.toggle() } label: {
                    HStack(spacing: 7) { IconView(isHeld ? .play : .pause, size: 13); Text(isHeld ? "play" : "pause") }.padding(.vertical, 12).contentShape(.rect)
                }
                .buttonStyle(Pressed())
                .accessibilityLabel(isHeld ? "Play the slideshow" : "Pause the slideshow")
            }
            .padding(.horizontal, 16)
            ScrollView(.horizontal) {
                LazyHStack(alignment: .top, spacing: 12) {
                    ForEach(rest) { item in
                        Button { isHeld = true; withAnimation(.easeInOut(duration: 0.6)) { current = item.id } } label: {
                            VStack(alignment: .leading, spacing: 1) {
                                Picture(url: item.image?.cover(.small)).frame(width: 104, height: 104).padding(.bottom, 6)
                                Text(item.name).font(.mono(14))
                                Text(item.artist).font(.mono(14, light: true)).foregroundStyle(.soft)
                            }
                            .lineLimit(1).frame(width: 104, alignment: .leading)
                        }
                        .buttonStyle(Pressed())
                    }
                }
            }
            .scrollIndicators(.hidden)
            .contentMargins(.horizontal, 16, for: .scrollContent)
            .contentMargins(.bottom, 0, for: .scrollContent)
        }
        .padding(.top, 22)
    }

    private func load() async {
        hasFailed = false
        do { days = try await Site.fetchDays() } catch { hasFailed = !(error is CancellationError) }
    }
}

struct SaveButton: View {
    let album: Album
    var isIcon = false
    @Environment(AppModel.self) private var app

    var body: some View {
        let isSaved = app.library.isSaved(album)
        Button { app.library.toggle(album) } label: {
            if isIcon { IconView(.bookmark, size: 14, isFilled: isSaved).frame(height: 14) } else { PillLabel(isSaved ? "saved" : "save", .bookmark, isFirst: true, isFilled: isSaved) }
        }
        .buttonStyle(Pill())
        .sensoryFeedback(.success, trigger: isSaved)
        .accessibilityLabel(isSaved ? "Remove \(album.name)" : "Save \(album.name)")
    }
}
