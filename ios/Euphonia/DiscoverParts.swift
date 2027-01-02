import SwiftUI

// Shows and the charts on Discover.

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

// The year's biggest albums as a wall, what's new, and every chart. A small menu changes the chart, and the slider goes through what's on it.
// The charts have all twenty as a list too.
struct ChartsPart: View {
    let charts: Charts
    private static let lists = ["Biggest No. 1s", "New albums", "Top songs", "All-time songs", "All-time albums", "Videos"]
    private static let most = 20
    @State private var chosen = lists[0]
    @State private var isLong = false
    @State private var videos: [(clip: Clip, name: String, artist: String)]?
    @State private var hasFailed = false
    @State private var watching: Watching?
    @Environment(AppModel.self) private var app

    var body: some View {
        let isList = Self.lists.dropFirst(2).contains(chosen)
        Part(big: "New and charting") {
            menu.padding(.horizontal, 16).padding(.top, -10).padding(.bottom, 6)
            if chosen == Self.lists[0] {
                CoverWall(weeks: charts.bigWeeks)
                note("Each cover is as big as what it sold in its first week at No. 1 in the US in the past year, sales and streams counted together. From Billboard, by way of Wikipedia.")
            } else if chosen == Self.lists[1] {
                ReleasesPart(charts: charts)
            } else {
                if chosen == Self.lists[5], videos == nil { watch.padding(.horizontal, 16) } else {
                    ChartSlide(entries: entries, isWide: chosen == Self.lists[5], open: chosen == Self.lists[5] ? { watch(from: $0.id) } : nil).id(chosen)
                    MoreButton(text: "see the whole list", isOpen: $isLong)
                    if isLong {
                        LazyVStack(alignment: .leading, spacing: 0) {
                            switch chosen {
                            case Self.lists[2]: songs(Array(charts.trendingSongs.prefix(Self.most)))
                            case Self.lists[3]: songs(Array(charts.topSongs.prefix(Self.most)))
                            case Self.lists[4]: albums(charts.streamedAlbums.prefix(Self.most))
                            default: watch
                            }
                        }
                        .padding(.horizontal, 16).padding(.top, 14)
                    }
                }
            }
        }
        .onChange(of: chosen) { isLong = false }
        .longList(in: "Charts", isOpen: Binding { isLong && isList } set: { isLong = $0 })
        .sheet(item: $watching) { VideoPlayer($0) }
        .task(id: chosen) { if chosen == Self.lists[5], videos == nil { await load() } }
    }

    private var menu: some View {
        Menu {
            Picker("Chart", selection: $chosen) { ForEach(Self.lists, id: \.self) { Text($0) } }
        } label: {
            HStack(spacing: 6) { Text(chosen).font(.mono(14)); IconView(.down, size: 10, weight: 1.2) }.foregroundStyle(Color.ink).frame(height: 40).contentShape(.rect)
        }
        .sensoryFeedback(.selection, trigger: chosen)
        .accessibilityHint("Changes the chart")
    }

    private var entries: [ChartSlide.Entry] {
        func song(_ song: Song, _ move: Move? = nil) -> ChartSlide.Entry {
            .init(id: song.id, image: song.image, name: SongNames.short(song.name), artist: song.artist, artistID: song.artistID, count: song.day ?? song.streams, note: song.day == nil ? "Spotify streams" : "US streams in the latest day", song: song, move: move)
        }
        return switch chosen {
        case Self.lists[2]: charts.trendingSongs.prefix(Self.most).map { song($0, charts.songMoves[$0.id]) }
        case Self.lists[3]: charts.topSongs.prefix(Self.most).map { song($0) }
        case Self.lists[4]: charts.streamedAlbums.prefix(Self.most).map { .init(id: $0.id, image: $0.image, name: $0.name, artist: $0.artist, artistID: $0.artistID, count: $0.streams, note: "Spotify streams", album: $0, song: $0.song) }
        default: (videos ?? []).prefix(Self.most).map { .init(id: $0.clip.id, image: $0.clip.image, name: $0.name, artist: $0.artist, count: $0.clip.views, note: "YouTube views") }
        }
    }

    private func watch(from id: String) { if let videos { watching = Watching(clips: videos.prefix(Self.most).map(\.clip), first: id) } }

    private func note(_ text: String) -> some View {
        Text(text).font(.mono(13, light: true)).foregroundStyle(.soft).lineSpacing(2).padding(.horizontal, 16).padding(.top, 16)
    }

    private func load() async {
        hasFailed = false
        do { videos = try await Site.fetchTrendingVideos() } catch { hasFailed = !(error is CancellationError) && !Task.isCancelled }
    }

    private func songs(_ list: [Song]) -> some View {
        ForEach(list) { SongRow(song: $0, list: list, move: chosen == Self.lists[2] ? charts.songMoves[$0.id] : nil, note: $0.day?.full) }
    }

    @ViewBuilder private var watch: some View {
        if let videos {
            ForEach(Array(videos.prefix(Self.most).enumerated()), id: \.element.clip.id) { place, video in
                row(place, video.clip.image, video.name, video.artist, video.clip.views, width: 71) { watch(from: video.clip.id) }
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
