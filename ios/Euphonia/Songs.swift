import SwiftUI

// Lists of songs, rows of albums and posters of shows, as the site sets them.

// What a long press on a song offers.
struct SongMenu: View {
    let song: Song
    var isOnAlbum = false
    var isOnArtist = false
    @Environment(AppModel.self) private var app

    var body: some View {
        let library = app.library
        if library.hasSong(song.id) {
            Button("Remove from your songs", systemImage: "minus.circle") { library.remove(song.id) }
        } else {
            Button("Add to your songs", systemImage: "plus") { library.add(song) }
        }
        Menu("Add to a playlist", systemImage: "text.badge.plus") {
            ForEach(library.playlists) { playlist in Button(playlist.name) { library.add(song, to: playlist.id) } }
            Button("New playlist", systemImage: "plus") { library.createPlaylist(with: song) }
        }
        Section {
            if let id = song.albumID, !isOnAlbum {
                Button("Go to album", systemImage: "square.stack") {
                    app.show(.album(app.known(id) ?? Album(id: id, name: "", artist: song.artist, artistID: song.artistID, image: song.image)))
                }
            }
            if let id = song.artistID, !isOnArtist {
                Button("Go to artist", systemImage: "music.mic") { app.show(.artist(ArtistRef(id: id, name: song.artist))) }
            }
        }
        Section {
            Button("Open in Apple Music", systemImage: "arrow.up.forward.app") { Links.open(song.apple ?? AppleMusic.search(song.name, song.artist)) }
            if let spotify = song.spotify { Button("Open in Spotify", systemImage: "arrow.up.forward.app") { Links.open(spotify) } }
            if let link = song.apple ?? song.spotify { ShareLink(item: link) { Label("Share song", systemImage: "square.and.arrow.up") } }
        }
    }
}

// A play mark in a ring that fills as the song plays, the name, and its streams in green.
struct SongRow: View {
    let song: Song
    let list: [Song]
    var move: Move?
    var hasCover = true
    var note: String? // In place of the streams
    var isOnAlbum = false
    var isOnArtist = false
    @Environment(Player.self) private var player

    private var isOn: Bool { player.isOn(song) }

    var body: some View {
        Button { player.toggle(song, in: list) } label: {
            HStack(spacing: 10) {
                ring
                if hasCover { Picture(url: song.image?.cover(.small)).frame(width: 40, height: 40) }
                VStack(alignment: .leading, spacing: 1) {
                    HStack(spacing: 6) {
                        Text(song.name).font(.mono(14)).lineLimit(hasCover ? 1 : 2)
                        if let move { MoveMark(move: move) }
                    }
                    if !isOnAlbum && !isOnArtist { Text(song.artist).font(.mono(14, light: true)).foregroundStyle(.soft).lineLimit(1) }
                }
                Spacer(minLength: 8)
                if let end = note ?? song.streams.flatMap({ $0 > 0 ? $0.full : nil }) { Text(end).font(.mono(14)).foregroundStyle(note == nil ? .streams : .soft).lineLimit(1).fixedSize() }
            }
            .padding(.vertical, hasCover ? 5 : 9)
            .contentShape(.rect)
        }
        .buttonStyle(Pressed())
        .contextMenu { SongMenu(song: song, isOnAlbum: isOnAlbum, isOnArtist: isOnArtist) }
        .accessibilityLabel([song.name, song.artist, song.streams.map { "\($0.full) streams" }].compactMap { $0 }.joined(separator: ", "))
        .accessibilityHint("Plays a 30-second preview")
    }

    private var ring: some View {
        ZStack {
            Circle().stroke(.rule, lineWidth: 1.5)
            if isOn {
                Circle().trim(from: 0, to: player.part).stroke(.streams, style: StrokeStyle(lineWidth: 1.5, lineCap: .round)).rotationEffect(.degrees(-90))
            }
            IconView(isOn && player.isPlaying ? .pause : .play, size: 11).offset(x: isOn && player.isPlaying ? 0 : 0.7)
                .opacity(player.looking == song.id || (isOn && player.isLoading) ? 0.3 : 1)
        }
        .frame(width: 22, height: 22)
    }
}

struct MoveMark: View {
    let move: Move

    var body: some View {
        switch move {
        case .new: Text("NEW").font(.mono(9)).foregroundStyle(.paper).padding(.horizontal, 6).padding(.vertical, 2).background(.ink, in: .capsule).accessibilityLabel("New on the chart")
        case .up(let places): Text("↑\(places)").font(.mono(11)).foregroundStyle(.streams).accessibilityLabel("Up \(places)")
        case .down(let places): Text("↓\(places)").font(.mono(11)).foregroundStyle(Rainbow.colors[1]).accessibilityLabel("Down \(places)")
        }
    }
}

struct SongList: View {
    let songs: [Song]
    var hasCovers = true
    var isOnAlbum = false
    var isOnArtist = false
    var note: (Song) -> String? = { _ in nil }

    var body: some View {
        LazyVStack(spacing: 0) {
            ForEach(Array(songs.enumerated()), id: \.offset) { _, song in
                SongRow(song: song, list: songs, hasCover: hasCovers, note: note(song), isOnAlbum: isOnAlbum, isOnArtist: isOnArtist)
            }
        }
        .padding(.horizontal, 16)
    }
}

// The same rows, five at a time, that swipe sideways.
struct SongGrid: View {
    let songs: [Song]
    var moves: [String: Move] = [:]

    var body: some View {
        ScrollView(.horizontal) {
            LazyHGrid(rows: Array(repeating: GridItem(.fixed(52), spacing: 0), count: min(5, max(1, songs.count))), spacing: 24) {
                ForEach(songs) { song in
                    SongRow(song: song, list: songs, move: moves[song.id])
                        .containerRelativeFrame(.horizontal) { width, _ in min(width - 56, 420) }
                }
            }
            .scrollTargetLayout()
        }
        .scrollIndicators(.hidden)
        .contentMargins(.horizontal, 16, for: .scrollContent)
        .contentMargins(.bottom, 0, for: .scrollContent)
        .scrollTargetBehavior(.viewAligned(limitBehavior: .always))
    }
}

// Things in a row that runs off the edge of the screen, so the cut-off one shows there's more.
struct Shelf<Items: RandomAccessCollection, Card: View>: View where Items.Element: Identifiable {
    let items: Items
    @ViewBuilder let card: (Items.Element) -> Card

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(alignment: .top, spacing: 14) { ForEach(items) { card($0) } }.scrollTargetLayout()
        }
        .scrollIndicators(.hidden)
        .contentMargins(.horizontal, 16, for: .scrollContent)
        .contentMargins(.bottom, 0, for: .scrollContent)
        .scrollTargetBehavior(.viewAligned)
    }
}

struct AlbumCard: View {
    let album: Album
    var width: CGFloat? = 150
    var isOnArtist = false
    @Environment(AppModel.self) private var app

    var body: some View {
        NavigationLink(value: Route.album(album)) {
            VStack(alignment: .leading, spacing: 1) {
                Picture(url: album.image?.cover(.large)).aspectRatio(1, contentMode: .fit).frame(height: width).padding(.bottom, 8)
                Text(album.name).font(.mono(14)).lineLimit(2)
                HStack(spacing: 0) {
                    Text(isOnArtist ? detail : album.artist)
                    if !isOnArtist, let number = album.streams?.short ?? album.year.map(String.init) { Text(" · \(number)").fixedSize() }
                }
                .font(.mono(14, light: true)).foregroundStyle(.soft).lineLimit(1)
            }
            .multilineTextAlignment(.leading)
            .frame(width: width)
        }
        .buttonStyle(Pressed())
        .contextMenu {
            Button(app.library.isSaved(album) ? "Remove from saved" : "Save album", systemImage: "bookmark") { app.library.toggle(album) }
            if let id = album.artistID, !isOnArtist {
                Button("Go to artist", systemImage: "music.mic") { app.show(.artist(ArtistRef(id: id, name: album.artist))) }
            }
            ShareLink(item: album.link) { Label("Share album", systemImage: "square.and.arrow.up") }
        }
    }

    private var detail: String {
        [album.type?.capitalized, album.year.map(String.init)].compactMap { $0 }.joined(separator: " · ")
    }
}

// A show like the posters outside a venue, with the day on the photo.
struct Poster: View {
    let show: Show
    var isOnArtist = false
    @Environment(AppModel.self) private var app

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Button {
                if let id = show.artistID, !isOnArtist { app.show(.artist(ArtistRef(id: id, name: show.artist))) } else if let url = show.url { Links.open(url) }
            } label: {
                Picture(url: show.image)
                    .frame(width: 248, height: 310)
                    .overlay { LinearGradient(stops: [.init(color: .clear, location: 0.45), .init(color: .black.opacity(0.62), location: 1)], startPoint: .top, endPoint: .bottom) }
                    .overlay(alignment: .bottomLeading) { Text(show.dayText.uppercased()).headline(32).foregroundStyle(.white).padding(14) }
                    .overlay(alignment: .topLeading) {
                        if show.isNear { Text("DC / DMV").font(.mono(12)).foregroundStyle(.black).padding(.horizontal, 9).padding(.vertical, 5).background(.white.opacity(0.88), in: .capsule).padding(12) }
                    }
            }
            .accessibilityLabel("\(show.artist), \(show.dayText)")
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(isOnArtist ? show.city : show.artist).font(.inter(18)).tracking(-0.4).lineLimit(1)
                    Text(isOnArtist ? show.venue : "\(show.venue), \(show.city)").font(.mono(13, light: true)).foregroundStyle(.soft).lineLimit(2)
                    if let url = show.url {
                        Button { Links.open(url) } label: { HStack(spacing: 8) { Text("tickets"); IconView(.arrow, size: 10, weight: 1.2) }.padding(.vertical, 5).contentShape(.rect) }
                    }
                }
                Spacer(minLength: 0)
                let isKept = app.library.isKept(show)
                Button { app.library.toggle(show) } label: { IconView(isKept ? .check : .add, size: 18).frame(width: 40, height: 40).contentShape(.rect) }
                    .offset(x: 10, y: -8)
                    .sensoryFeedback(.success, trigger: isKept)
                    .accessibilityLabel(isKept ? "Remove this show" : "Keep this show")
            }
        }
        .frame(width: 248)
        .buttonStyle(Pressed())
    }
}

// Two small pictures, a question, and an arrow.
struct Teaser: View {
    let kind: String
    let title: String
    let images: [URL?]
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {
                HStack(spacing: 2) { ForEach(Array(images.prefix(2).enumerated()), id: \.offset) { Picture(url: $0.element?.cover(.small)).frame(width: 44, height: 44) } }
                VStack(alignment: .leading, spacing: 1) {
                    Text(kind).font(.mono(12))
                    Text(title).font(.inter(17)).tracking(-0.5)
                }
                .lineLimit(1)
                Spacer(minLength: 0)
                IconView(.arrow, size: 12, weight: 1.2)
            }
            .padding(.vertical, 11).padding(.horizontal, 16).contentShape(.rect)
        }
        .buttonStyle(Pressed())
    }
}
