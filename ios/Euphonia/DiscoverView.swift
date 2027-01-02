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
                        NewToYouPart().section("New to you")
                        if !charts.nextShows.isEmpty { TourPart(shows: charts.nextShows).section("Tour") }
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

// The trending albums, or the latest day's top songs. The slider under the cover is the one from the year they were 17: the cover, the
// words, the count and the music all change as it's dragged. Nothing moves until the listener moves it.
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
    @State private var isSwiping = false
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player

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
            let ids = items.map(\.id), open = items.indices.contains(index) ? items[index].id : nil
            cover(items, index).modifier(Flick(ids: ids, current: open, isSwiping: $isSwiping) { current = $0 })
            about(items.indices.contains(index) ? items[index] : nil).padding(.horizontal, 16).padding(.top, 8)
            if items.indices.contains(index) {
                let item = items[index]
                // What it is, then the way to the others, then what people made of it
                name(item).padding(.horizontal, 16)
                    .modifier(Flick(ids: ids, current: open, isFelt: false, isSwiping: $isSwiping) { current = $0 })
                Ruler(values: Array(1...items.count), value: index + 1, name: "Place on the chart", loops: true) { if items.indices.contains($0 - 1) { current = items[$0 - 1].id } }.id(kind).padding(.top, 16)
                count(item, rank: index + 1).padding(.horizontal, 16).padding(.top, 16)
            }
            if items.isEmpty {
                if hasFailed { Problem(text: "Couldn't load these") { Task { await load() } } } else { Waiting().frame(height: 330, alignment: .topLeading) }
            }
        }
        .task(id: kind) {
            current = nil
            if kind != .albums, days == nil { await load() }
        }
        .task(id: "\(current ?? "")\(kind)\(items.count)") { await getReady(items, around: index) }
        .task(id: "\(current ?? "")\(kind)\(items.count)count") { await count(items, from: index) }
        .task(id: current) { await follow(items) }
        // The player went on to the next one by itself, or from its own buttons
        .onChange(of: player.song?.id) {
            if !isSwiping, let next = items.first(where: { $0.song.map(player.isOn) == true }), next.id != items[index].id { withAnimation(.easeInOut(duration: 0.6)) { current = next.id } }
        }
    }

    private func isYours(_ item: Item) -> Bool { item.artistID.map(app.library.loved.contains) ?? false }

    private func cover(_ items: [Item], _ index: Int) -> some View {
        ZStack {
            Color(white: 0.867)
            if items.indices.contains(index) {
                let item = items[index]
                let isPlaying = item.song.map { player.isOn($0) && player.isPlaying } ?? false
                // The whole cover plays it. Its name leads to the album.
                Button { play(item, items) } label: { Picture(url: item.image?.cover(.hero), first: quick(item)) }
                    .buttonStyle(.plain)
                    .id(item.id).transition(.opacity)
                    .accessibilityLabel(item.song == nil ? "\(item.name) by \(item.artist)" : "\(isPlaying ? "Pause" : "Play") \(item.song?.name ?? item.name) by \(item.artist)")
                if item.song != nil {
                    Button { play(item, items) } label: { GlassPlay(isPlaying: isPlaying, isBusy: player.looking == item.song?.id, isTouched: true, hasRing: item.song.map(player.isOn) ?? false) }
                        .buttonStyle(.plain).sensoryFeedback(.impact, trigger: isPlaying)
                        .padding(.horizontal, 14).padding(.bottom, 18).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
                        .accessibilityHidden(true) // The cover does the same
                }
            }
        }
        .aspectRatio(1, contentMode: .fit) // The whole cover, with only the play button on it
        .clipped()
    }

    // Whichever is there already, so a quick drag shows every one
    private func quick(_ item: Item) -> URL? {
        let large = item.image?.cover(.large)
        return Pictures.ready(large) == nil ? item.image?.cover(.small) : large
    }

    // The covers a flick away
    private func getReady(_ items: [Item], around index: Int) async {
        guard !items.isEmpty else { return }
        for step in [1, -1, 2, -2] where !Task.isCancelled { _ = await Pictures.load(items[(index + step + items.count * 2) % items.count].image?.cover(.large)) }
    }

    // Which chart, and how this one moved on it. Here even when a chart couldn't load, so there's a way to another.
    private func about(_ item: Item?) -> some View {
        HStack(spacing: 8) {
            Menu {
                Picker("Chart", selection: $kind) {
                    Text("Albums").tag(Kind.albums)
                    Text("Songs").tag(Kind.global)
                    Text("Songs in the US").tag(Kind.us)
                }
            } label: {
                HStack(spacing: 6) {
                    Text(kind == .albums ? "Trending albums" : kind == .global ? "Trending songs" : "Trending in the US").font(.mono(14))
                    IconView(.down, size: 10, weight: 1.2)
                }
                .foregroundStyle(Color.ink).frame(height: 40).contentShape(.rect)
            }
            .accessibilityHint("Changes the chart")
            Spacer(minLength: 0)
            if let item {
                if isYours(item) { Text("one of yours").font(.mono(13, light: true)).foregroundStyle(.soft) }
                if let move = item.move { MoveMark(move: move) }
            }
        }
        .lineLimit(1)
        .sensoryFeedback(.selection, trigger: kind)
    }

    private func album(_ item: Item) -> Album? {
        item.album ?? item.song.flatMap { song in song.albumID.map { app.known($0) ?? Album(id: $0, name: "", artist: song.artist, artistID: song.artistID, image: song.image) } }
    }
    private func open(_ item: Item) { if !isSwiping, let album = album(item) { app.show(.album(album)) } }

    private func play(_ item: Item, _ items: [Item]) {
        guard !isSwiping else { return }
        guard let song = item.song else { return open(item) }
        player.toggle(song, in: items.compactMap(\.song))
    }

    // Once one of these plays, the music comes along with a flick.
    private func follow(_ items: [Item]) async {
        guard let song = items.first(where: { $0.id == current })?.song, player.isPlaying, !player.isOn(song), items.contains(where: { $0.song.map(player.isOn) == true }) else { return }
        try? await Task.sleep(for: .seconds(0.4)) // Not for each one they flick past
        if !Task.isCancelled, player.isPlaying, !player.isOn(song) { player.toggle(song, in: items.compactMap(\.song)) }
    }

    private func name(_ item: Item) -> some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                // Always as high as two lines, so the slider stays under the finger
                Button { open(item) } label: { Text(item.name.uppercased()).headline(item.name.count > 34 ? 28 : 36).lineLimit(item.name.count > 34 ? 3 : 2).minimumScaleFactor(0.6).multilineTextAlignment(.leading).frame(height: 78, alignment: .leading).contentShape(.rect) }
                    .buttonStyle(Pressed()).accessibilityHint("Opens the album")
                Group {
                    if let id = item.artistID {
                        Button { if !isSwiping { app.show(.artist(ArtistRef(id: id, name: item.artist))) } } label: { RainbowText(item.artist) }.buttonStyle(Pressed())
                    } else {
                        RainbowText(item.artist)
                    }
                }
            }
            .lineLimit(1)
            Spacer(minLength: 0)
            if let album = item.album { SaveButton(album: album, isIcon: true) } else if let song = item.song { AddButton(song: song, isIcon: true) }
        }
    }

    // Each takes the same room, so nothing moves between them
    private func count(_ item: Item, rank: Int) -> some View {
        let counted = tracks[item.id].map { $0.reduce(0) { $0 + ($1.streams ?? 0) } }
        let streams = item.plays ?? counted ?? item.album?.streams ?? 0
        return VStack(alignment: .leading, spacing: 0) {
            Button { open(item) } label: {
                HStack(spacing: 12) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(streams.full).figure(40).contentTransition(.numericText(value: Double(streams))).lineLimit(1).minimumScaleFactor(0.7)
                            .animation(.snappy(duration: 0.45), value: streams) // Rolls during a drag too
                        Text(item.plays == nil ? "Spotify streams" : "Spotify streams in one day\(day)").font(.mono(13, light: true)).foregroundStyle(.soft).lineLimit(1)
                    }
                    Spacer(minLength: 0)
                    if album(item) != nil { IconView(.arrow, size: 14) }
                }
                .contentShape(.rect)
            }
            .buttonStyle(Pressed()).disabled(album(item) == nil)
            .accessibilityHint("Opens the album, with the streams of every song")
            Text(meaning(item, rank - 1) ?? " ").font(.mono(14)).lineSpacing(2).lineLimit(3, reservesSpace: true).minimumScaleFactor(0.8).padding(.top, 8)
            Group {
                if let album = item.album {
                    if Ratings.canRate(album) { RatingRow(album: album, isShort: true) }
                } else if let song = item.song {
                    RateSong(song: song, hasStars: true)
                }
            }
            .id(item.id).padding(.top, 14)
        }
    }

    // What the number means
    private func meaning(_ item: Item, _ index: Int) -> String? {
        if let plays = item.plays { return plays > 0 ? (kind == .us ? InScale.us(index, plays) : InScale.global(index, plays)) : nil }
        return tracks[item.id].flatMap { InScale.album(index, $0.map { ($0.streams ?? 0, $0.ms ?? 0) }, out: item.album?.date) }
    }

    // The songs of the album that's up, and of the next one
    private func count(_ items: [Item], from index: Int) async {
        guard kind == .albums, !items.isEmpty else { return }
        if current != nil { try? await Task.sleep(for: .seconds(0.3)) } // Not for each one they drag past
        guard !Task.isCancelled else { return }
        for item in [items[index], items[(index + 1) % items.count]] where tracks[item.id] == nil {
            guard let album = item.album, let songs = try? await Site.fetchTracks(album) else { continue }
            tracks[item.id] = songs
        }
    }

    private var day: String {
        guard let date = days?[kind == .us ? "us" : "global"]?.date else { return "" }
        return ", " + date.formatted(Date.FormatStyle(timeZone: .gmt).month(.abbreviated).day()).uppercased()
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
