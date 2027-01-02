import SwiftUI

// The latest albums that aren't already at the top of Discover, as covers to flick through like records. Once the music is on,
// it changes with the cover in the middle.
struct ReleasesPart: View {
    let charts: Charts
    @State private var current: String?
    @State private var isFlicked = false // The covers are moved by hand, and not by the slider
    @State private var found: [String: Song] = [:] // Looked up on Apple Music, by album
    @State private var missing: Set<String> = []
    @State private var looking: String?
    @State private var ratings: [String: Ratings] = [:]
    @State private var waiting: Task<Void, Never>?
    @State private var width: CGFloat = 400
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player
    @Environment(\.accessibilityReduceMotion) private var isStill

    private static let most = 10

    private var albums: [Album] {
        func title(_ album: Album) -> String { "\(AppleMusic.base(album.name)) \(album.artist)" } // Some albums are out more than once
        var seen = Set(charts.trending.map(title))
        return Array(charts.newReleases.filter { seen.insert(title($0)).inserted }.prefix(Self.most))
    }

    private func song(on album: Album) -> Song? { found[album.id] ?? (charts.mix + charts.trendingSongs).first { $0.albumID == album.id && $0.preview != nil } }
    private func isOn(_ album: Album) -> Bool { song(on: album).map(player.isOn) ?? false }

    var body: some View {
        let albums = albums
        if let album = albums.first(where: { $0.id == current }) ?? albums.first {
            VStack(alignment: .leading, spacing: 0) {
                records(albums, album)
                if albums.count > 1 {
                    Ruler(values: Array(1...albums.count), value: (albums.firstIndex { $0.id == album.id } ?? 0) + 1, name: "New album", loops: true, label: { "\($0) of \(albums.count)" }) { place in
                        guard albums.indices.contains(place - 1) else { return }
                        isFlicked = false
                        withAnimation(.smooth(duration: 0.3)) { current = albums[place - 1].id }
                    }
                    .id(albums.count).padding(.bottom, 14)
                }
                words(album, place: albums.firstIndex { $0.id == album.id } ?? 0, of: albums.count, isOurs: albums.contains(where: isOn)).padding(.horizontal, 16)
            }
            // The player moves on by itself, or from its own buttons.
            .onChange(of: player.song?.id) {
                if let next = albums.first(where: isOn), next.id != current, waiting == nil { withAnimation(.smooth(duration: 0.4)) { current = next.id } }
            }
            .task(id: "\(album.id) \(app.account.user?.id ?? "")") {
                try? await Task.sleep(for: .seconds(0.4)) // Not for each one they flick past
                guard !Task.isCancelled, Ratings.canRate(album), let rated = try? await Ratings.fetch(album, app.account) else { return }
                ratings[album.id] = rated
            }
        }
    }

    // The middle one is flat and big. Those beside it turn away, as in a box of records.
    private func records(_ albums: [Album], _ open: Album) -> some View {
        let side = min(width * 0.74, 340)
        return ScrollView(.horizontal) {
            HStack(spacing: -side * 0.2) {
                ForEach(albums) { album in
                    let isOpen = album.id == open.id, isPlaying = player.isPlaying && isOn(album)
                    Button { isOpen ? tap(album, albums) : withAnimation(.smooth(duration: 0.4)) { current = album.id } } label: {
                        Picture(url: album.image?.cover(.large)).frame(width: side, height: side)
                            .overlay(alignment: .bottomTrailing) {
                                if isOpen, !missing.contains(album.id) {
                                    GlassPlay(isPlaying: isPlaying, isBusy: looking == album.id, isMoving: true).padding(12).transition(.opacity)
                                }
                            }
                            .shadow(color: .black.opacity(0.28), radius: 14, y: 8)
                            .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(isPlaying ? "Pause" : "Play") \(album.name) by \(album.artist)")
                    .scrollTransition(.interactive, axis: .horizontal) { [isStill] record, phase in
                        record.scaleEffect(1 - 0.2 * abs(phase.value)).rotation3DEffect(.degrees(isStill ? 0 : phase.value * -38), axis: (0, 1, 0), perspective: 0.5)
                    }
                    .zIndex(isOpen ? 1 : 0)
                }
            }
            .scrollTargetLayout()
            .padding(.vertical, 22)
        }
        .scrollIndicators(.hidden)
        .scrollClipDisabled() // For the shadows
        .contentMargins(.horizontal, (width - side) / 2, for: .scrollContent)
        .contentMargins(.bottom, 0, for: .scrollContent)
        .scrollTargetBehavior(.viewAligned)
        .scrollPosition(id: Binding { current } set: { if isFlicked { current = $0 } }, anchor: .center)
        .onScrollPhaseChange { _, phase in if phase == .interacting { isFlicked = true } }
        .padding(.top, -14)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        .sensoryFeedback(.selection, trigger: current)
        .onChange(of: current) { follow(albums) }
    }

    private func words(_ album: Album, place: Int, of count: Int, isOurs: Bool) -> some View {
        let day = album.date?.formatted(Date.FormatStyle(timeZone: .gmt).month(.abbreviated).day())
        let song = song(on: album)
        return VStack(spacing: 4) {
            Button { app.show(.album(album)) } label: { Text(album.name).headline(28).lineLimit(2).minimumScaleFactor(0.7).contentShape(.rect) }.buttonStyle(Pressed())
            Group {
                if let id = album.artistID { Button { app.show(.artist(ArtistRef(id: id, name: album.artist))) } label: { RainbowText(album.artist) }.buttonStyle(Pressed()) } else { RainbowText(album.artist) }
            }
            .lineLimit(1)
            Text(missing.contains(album.id) ? "No preview of this one" : isOurs ? [day, song.map { SongNames.short($0.name) }].compactMap { $0 }.joined(separator: " · ") : "Tap the cover, then flick. The music follows.")
                .font(.mono(14, light: true)).foregroundStyle(.soft).lineLimit(1).minimumScaleFactor(0.8).padding(.top, 4)
            HStack(spacing: 8) {
                if Ratings.canRate(album) { Button { app.show(.album(album)) } label: { PillLabel(rating(album), .arrow) }.buttonStyle(Pill()).accessibilityLabel("\(rating(album)), \(album.name)") }
                SaveButton(album: album, isIcon: true)
            }
            .padding(.top, 12)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity, minHeight: 172, alignment: .top)
    }

    private func rating(_ album: Album) -> String {
        if let mine = ratings[album.id]?.mine { return "you gave it \(Ratings.inWords(mine))" }
        guard let ratings = ratings[album.id], ratings.count > 0 else { return "rate it first" }
        return "\(ratings.score) from \(ratings.counted)"
    }

    // Another cover is in the middle. If one of these was playing, now it's this one's turn.
    private func follow(_ albums: [Album]) {
        waiting?.cancel()
        waiting = nil
        looking = nil
        guard let album = albums.first(where: { $0.id == current }), !isOn(album), player.isPlaying, albums.contains(where: isOn) else { return }
        waiting = Task {
            try? await Task.sleep(for: .seconds(0.25)) // So a quick flick past a few doesn't stutter
            if !Task.isCancelled { await play(album, albums) }
        }
    }

    private func tap(_ album: Album, _ albums: [Album]) {
        if let song = song(on: album), player.isOn(song) { return player.toggle(song, in: nil) }
        waiting?.cancel()
        waiting = Task { await play(album, albums) }
    }

    private func play(_ album: Album, _ albums: [Album]) async {
        if song(on: album) == nil, !missing.contains(album.id) {
            looking = album.id
            do {
                let first = try await AppleMusic.tracks(of: album).first { $0.preview != nil }
                if let first { found[album.id] = first } else if !Task.isCancelled { missing.insert(album.id) }
            } catch {} // No connection, so another tap tries again
            if looking == album.id { looking = nil }
        }
        guard !Task.isCancelled else { return }
        waiting = nil
        if let song = song(on: album), !player.isOn(song) { player.toggle(song, in: albums.compactMap(self.song(on:))) }
    }
}
