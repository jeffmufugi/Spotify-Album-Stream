import SwiftUI

// One chart, one place at a time: the cover, the slider, what it is, its number and its stars. The same order and feel as the top of
// Discover. Once one of them plays, the music comes along.
struct ChartSlide: View {
    struct Entry: Identifiable {
        var id: String
        var image: URL?
        var name: String
        var artist: String
        var artistID: String?
        var count: Int?
        var note: String // What the number counts
        var album: Album?
        var song: Song?
        var move: Move?
    }

    let entries: [Entry]
    var isWide = false // Videos
    var open: ((Entry) -> Void)? // Else a tap on the picture plays it, or opens its album
    @State private var current: String?
    @State private var isSwiping = false
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player

    private var songs: [Song] { entries.compactMap(\.song) }

    var body: some View {
        let index = entries.firstIndex { $0.id == current } ?? 0
        if entries.indices.contains(index) {
            let entry = entries[index], ids = entries.map(\.id)
            VStack(alignment: .leading, spacing: 0) {
                // The flick is on what's around the picture, as the picture itself changes under the finger
                VStack(spacing: 0) { picture(entry).id(entry.id) }
                    .frame(maxWidth: .infinity).contentShape(.rect)
                    .modifier(Flick(ids: ids, current: entry.id, isSwiping: $isSwiping) { current = $0 })
                if entries.count > 1 {
                    Ruler(values: Array(1...entries.count), value: index + 1, name: "Place on the chart", loops: true) { if entries.indices.contains($0 - 1) { current = entries[$0 - 1].id } }
                        .id(entries.count).padding(.top, 10)
                }
                words(entry).padding(.horizontal, 16).padding(.top, 12)
            }
            .task(id: entry.id) { await follow(entry) }
            .task(id: entry.id) {
                guard (try? await Task.sleep(for: .seconds(0.15))) != nil else { return }
                for step in [1, -1, 2, -2] where !Task.isCancelled { _ = await Pictures.load(entries[(index + step + entries.count * 2) % entries.count].image?.cover(.large)) }
            }
            .task { for entry in entries where !Task.isCancelled { _ = await Pictures.load(entry.image?.cover(.small)) } } // So a quick slide shows every one
            .onChange(of: player.song?.id) {
                if !isSwiping, let next = entries.first(where: { $0.song.map(player.isOn) == true }), next.id != entry.id { withAnimation(.easeInOut(duration: 0.5)) { current = next.id } }
            }
        }
    }

    private func picture(_ entry: Entry) -> some View {
        let isOn = entry.song.map(player.isOn) ?? false, isPlaying = isOn && player.isPlaying
        return Button { tap(entry) } label: {
            Picture(url: entry.image?.cover(.large), first: entry.image?.cover(.small))
                .aspectRatio(isWide ? 16 / 9 : 1, contentMode: .fit).frame(maxWidth: isWide ? .infinity : 284)
                .overlay(alignment: .bottomTrailing) {
                    if entry.song != nil || open != nil { GlassPlay(isPlaying: isPlaying, isBusy: entry.song != nil && player.looking == entry.song?.id, isTouched: true, hasRing: isOn).padding(12) }
                }
                .contentShape(.rect)
        }
        .buttonStyle(.plain).padding(.horizontal, isWide ? 16 : 0)
        .sensoryFeedback(.impact, trigger: isPlaying)
        .accessibilityLabel("\(isPlaying ? "Pause" : entry.song != nil || open != nil ? "Play" : "Open") \(entry.name) by \(entry.artist)")
    }

    private func words(_ entry: Entry) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: 10) {
                        Button { show(entry) } label: { Text(entry.name.uppercased()).headline(24).minimumScaleFactor(0.7).contentShape(.rect) }.buttonStyle(Pressed())
                        if let move = entry.move { MoveMark(move: move) }
                    }
                    Group {
                        if let id = entry.artistID { Button { if !isSwiping { app.show(.artist(ArtistRef(id: id, name: entry.artist))) } } label: { RainbowText(entry.artist) }.buttonStyle(Pressed()) } else { RainbowText(entry.artist) }
                    }
                }
                .lineLimit(1)
                Spacer(minLength: 0)
                if let album = entry.album { SaveButton(album: album, isIcon: true) } else if let song = entry.song { AddButton(song: song, isIcon: true) }
            }
            .frame(minHeight: 54)
            Text(entry.count?.full ?? " ").figure(34).contentTransition(.numericText(value: Double(entry.count ?? 0))).animation(.snappy(duration: 0.45), value: entry.count)
                .lineLimit(1).minimumScaleFactor(0.7).padding(.top, 8)
            Text(entry.note).font(.mono(13, light: true)).foregroundStyle(.soft)
            Group {
                if let album = entry.album { if Ratings.canRate(album) { RatingRow(album: album, isShort: true) } } else if let song = entry.song { RateSong(song: song, hasStars: true) }
            }
            .id(entry.id).padding(.top, 14)
        }
    }

    private func album(_ entry: Entry) -> Album? {
        entry.album ?? entry.song.flatMap { song in song.albumID.map { app.known($0) ?? Album(id: $0, name: "", artist: song.artist, artistID: song.artistID, image: song.image) } }
    }
    private func show(_ entry: Entry) {
        guard !isSwiping else { return }
        if let album = album(entry) { app.show(.album(album)) } else { open?(entry) }
    }
    private func tap(_ entry: Entry) {
        guard !isSwiping else { return } // Lifting the finger after a flick isn't a tap
        if let open { open(entry) } else if let song = entry.song { player.toggle(song, in: songs) } else { show(entry) }
    }

    private func follow(_ entry: Entry) async {
        guard let song = entry.song, player.isPlaying, !player.isOn(song), songs.contains(where: player.isOn) else { return }
        guard (try? await Task.sleep(for: .seconds(0.4))) != nil else { return } // Not for each one they slide past
        if player.isPlaying, !player.isOn(song) { player.toggle(song, in: songs) }
    }
}
