import SwiftUI

// Shows, new releases and the charts on Discover.

// A row of choices, one at a time.
struct ChoicePills: View {
    let choices: [String]
    @Binding var choice: String

    var body: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 8) {
                ForEach(choices, id: \.self) { name in
                    Button(name) { choice = name }.buttonStyle(Pill(isOn: name == choice, isQuiet: true)).accessibilityAddTraits(name == choice ? .isSelected : [])
                }
            }
        }
        .scrollIndicators(.hidden)
        .contentMargins(.horizontal, 16, for: .scrollContent)
        .contentMargins(.bottom, 0, for: .scrollContent)
    }
}

private struct MoreButton: View {
    let text: String
    @Binding var isOpen: Bool

    var body: some View {
        Button { withAnimation(.easeOut(duration: 0.3)) { isOpen.toggle() } } label: { PillLabel(isOpen ? "show less" : text, isOpen ? .up : .down) }
            .buttonStyle(Pill()).padding(.horizontal, 16).padding(.top, 16)
    }
}

// The five nearest or soonest as posters, and everyone's in a list.
struct TourPart: View {
    let shows: [Show]
    @State private var isOpen = false
    @Environment(AppModel.self) private var app

    var body: some View {
        Part(big: "On tour", note: "Near DC first. Tap + to keep a show.") {
            Shelf(items: shows.prefix(5)) { Poster(show: $0) }
            if isOpen {
                LazyVStack(spacing: 0) { ForEach(shows.dropFirst(5)) { row($0) } }.padding(.horizontal, 16).padding(.top, 14)
            }
            if shows.count > 5 { MoreButton(text: "show all \(shows.count)", isOpen: $isOpen) }
        }
        .longList(in: "Tour", isOpen: $isOpen)
    }

    private func row(_ show: Show) -> some View {
        let isKept = app.library.isKept(show)
        return HStack(spacing: 14) {
            Button { if let id = show.artistID { app.show(.artist(ArtistRef(id: id, name: show.artist))) } else if let url = show.url { Links.open(url) } } label: {
                HStack(spacing: 14) {
                    Text(show.dayText.uppercased()).frame(width: 66, alignment: .leading)
                    VStack(alignment: .leading, spacing: 1) {
                        Text(show.artist)
                        Text("\(show.venue), \(show.city)").font(.mono(14, light: true)).foregroundStyle(.soft)
                    }
                    .lineLimit(1)
                    Spacer(minLength: 0)
                }
                .padding(.vertical, 9).contentShape(.rect)
            }
            Button { app.library.toggle(show) } label: { IconView(isKept ? .check : .add, size: 16).frame(width: 40, height: 44).contentShape(.rect) }
                .offset(x: 12).sensoryFeedback(.success, trigger: isKept).accessibilityLabel(isKept ? "Remove this show" : "Keep this show")
        }
        .buttonStyle(Pressed())
        .overlay(alignment: .bottom) { Rule() }
    }
}

// The latest albums that aren't already at the top of the page, to hear and rate.
struct ReleasesPart: View {
    let charts: Charts

    private var albums: [Album] {
        func title(_ album: Album) -> String { "\(AppleMusic.base(album.name)) \(album.artist)" } // Some albums are out more than once
        let onTop = Set(charts.trending.map(title))
        return Array(charts.newReleases.filter { !onTop.contains(title($0)) }.prefix(6))
    }

    var body: some View {
        Part(big: "New releases") { Shelf(items: albums) { ReleaseCard(album: $0, known: song(on: $0)) } }
    }

    private func song(on album: Album) -> Song? { (charts.mix + charts.trendingSongs).first { $0.albumID == album.id && $0.preview != nil } }
}

private struct ReleaseCard: View {
    let album: Album
    let known: Song?
    @State private var songs: [Song] = []
    @State private var isLooking = false
    @State private var isMissing = false
    @State private var ratings: Ratings?
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player

    var body: some View {
        let list = songs.isEmpty ? known.map { [$0] } ?? [] : songs
        let isPlaying = player.isPlaying && list.contains(where: player.isOn)
        VStack(alignment: .leading, spacing: 4) {
            AlbumCard(album: album, width: 210)
                .overlay(alignment: .topLeading) {
                    if let day = album.date?.formatted(Date.FormatStyle(timeZone: .gmt).month(.abbreviated).day()) {
                        Text(day).font(.mono(14)).foregroundStyle(.black).padding(.horizontal, 9).padding(.vertical, 5).background(.white.opacity(0.88), in: .capsule).padding(10).allowsHitTesting(false)
                    }
                }
                .overlay(alignment: .top) {
                    if !isMissing {
                        Button { play(list) } label: {
                            IconView(isPlaying ? .pause : .play, size: 14).foregroundStyle(.black).opacity(isLooking ? 0.3 : 1).frame(width: 44, height: 44).background(.white.opacity(0.92), in: .circle)
                        }
                        .buttonStyle(Pressed()).padding(10).frame(width: 210, height: 210, alignment: .bottomTrailing)
                        .accessibilityLabel("\(isPlaying ? "Pause" : "Play") \(album.name)")
                    }
                }
            if Ratings.canRate(album) {
                Button { app.show(.album(album)) } label: {
                    HStack(spacing: 8) { Text(rating).font(.mono(14)); IconView(.arrow, size: 10, weight: 1.2) }.padding(.vertical, 6).contentShape(.rect)
                }
                .buttonStyle(Pressed()).accessibilityLabel("\(rating), \(album.name)")
            }
        }
        .task(id: app.account.user?.id) { if Ratings.canRate(album) { ratings = (try? await Ratings.fetch(album, app.account)) ?? ratings } }
    }

    private var rating: String {
        if let mine = ratings?.mine { return "you gave it \(Ratings.inWords(mine))" }
        guard let ratings, ratings.count > 0 else { return "rate it first" }
        return "\(ratings.score) from \(ratings.counted)"
    }

    private func play(_ list: [Song]) {
        if let on = list.first(where: player.isOn) { return player.toggle(on, in: list) }
        if let first = list.first { return player.toggle(first, in: list) }
        guard !isLooking else { return }
        isLooking = true
        Task {
            songs = ((try? await AppleMusic.tracks(of: album)) ?? []).filter { $0.preview != nil }
            isLooking = false
            if songs.isEmpty { isMissing = true } else { player.play(songs) }
        }
    }
}

// Every chart in one place, one at a time: ten rows, or twenty.
struct ChartsPart: View {
    let charts: Charts
    private static let lists = ["Trending songs", "Trending videos", "All-time songs", "All-time albums"]
    @State private var chosen = lists[0]
    @State private var isLong = false
    @State private var videos: [(clip: Clip, name: String, artist: String)]?
    @State private var hasFailed = false
    @State private var reading: Reading?
    @Environment(AppModel.self) private var app

    var body: some View {
        let most = isLong ? 20 : 10
        Part(big: "Charts") {
            ChoicePills(choices: Self.lists, choice: $chosen).padding(.bottom, 12)
            VStack(alignment: .leading, spacing: 0) {
                switch chosen {
                case Self.lists[0]: songs(Array(charts.trendingSongs.prefix(most)))
                case Self.lists[1]: watch(most)
                case Self.lists[2]: songs(Array(charts.topSongs.prefix(most)))
                default: albums(charts.streamedAlbums.prefix(most))
                }
            }
            .padding(.horizontal, 16)
            MoreButton(text: "show the top 20", isOpen: $isLong)
        }
        .sheet(item: $reading) { ReaderView(reading: $0) }
        .task(id: chosen) { if chosen == Self.lists[1], videos == nil { await load() } }
    }

    private func load() async {
        hasFailed = false
        do { videos = try await Site.fetchTrendingVideos() } catch { hasFailed = !(error is CancellationError) && !Task.isCancelled }
    }

    private func songs(_ list: [Song]) -> some View {
        ForEach(list) { SongRow(song: $0, list: list, move: chosen == Self.lists[0] ? charts.songMoves[$0.id] : nil) }
    }

    @ViewBuilder private func watch(_ most: Int) -> some View {
        if let videos {
            ForEach(Array(videos.prefix(most).enumerated()), id: \.element.clip.id) { place, video in
                row(place, video.clip.image, video.name, video.artist, video.clip.views, width: 71) { reading = Reading(videos.prefix(most).map { .clip($0.clip) }, first: video.clip.id) }
            }
        } else if hasFailed {
            Button("couldn't load the videos, try again") { Task { await load() } }.buttonStyle(Pressed()).padding(.vertical, 12)
        } else {
            Text("Loading…").foregroundStyle(.soft).padding(.vertical, 12).frame(minHeight: 500, alignment: .top) // As tall as ten rows, so the page doesn't jump
        }
    }

    private func albums(_ list: ArraySlice<Album>) -> some View {
        ForEach(Array(list.enumerated()), id: \.element.id) { place, album in
            row(place, album.image?.cover(.small), album.name, album.artist, album.streams, width: 40) { app.show(.album(album)) }
        }
    }

    private func row(_ place: Int, _ image: URL?, _ name: String, _ artist: String, _ count: Int?, width: CGFloat, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Text(String(format: "%02d", place + 1)).font(.mono(14)).frame(width: 22)
                Picture(url: image).frame(width: width, height: 40)
                VStack(alignment: .leading, spacing: 1) {
                    Text(name)
                    Text(artist).font(.mono(16, light: true)).foregroundStyle(.soft)
                }
                .lineLimit(1)
                Spacer(minLength: 8)
                if let count { Text(count.full).foregroundStyle(.streams).lineLimit(1).fixedSize() }
            }
            .padding(.vertical, 5).contentShape(.rect)
        }
        .buttonStyle(Pressed())
    }
}
