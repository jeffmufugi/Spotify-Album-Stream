import SwiftUI

struct AlbumView: View {
    @State private var album: Album
    @State private var tracks: [Song]?
    @State private var isCounted = true // False when the site can't look up its streams
    @State private var hasFailed = false
    @State private var colors: ArtColors?
    @Environment(AppModel.self) private var app

    init(album: Album) { _album = State(initialValue: album) }

    private var total: Int { (tracks ?? []).reduce(0) { $0 + ($1.streams ?? 0) } }

    private var isApple: Bool { album.id.hasPrefix("apple-") }

    var body: some View {
        ScrollView {
            if hasFailed {
                Problem(text: "Couldn't load this album") { Task { await load() } }.padding(.top, 100)
            } else if album.name.isEmpty {
                Waiting().padding(.top, 100)
            } else {
                VStack(alignment: .leading, spacing: 24) {
                    Picture(url: album.image?.cover(.hero), first: album.image?.cover(.small)).aspectRatio(1, contentMode: .fit).id("top")
                    header.background(alignment: .top) { Glow(colors: colors).padding(.top, -24) }
                    list
                    if isCounted, let tracks, total > 0 { stats(tracks).section("Stats") }
                    if let id = album.artistID {
                        Part {
                            Button { app.show(.artist(ArtistRef(id: id, name: album.artist))) } label: { PillLabel("more from \(album.artist)", .arrow) }.buttonStyle(Pill()).padding(.horizontal, 16)
                        }
                    }
                    PageEnd()
                }
            }
        }
        .page(cover: hasFailed || album.name.isEmpty ? 0 : 390)
        .ignoresSafeArea(edges: hasFailed || album.name.isEmpty ? [] : .top)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { ShareLink(item: album.link) { IconView(.share, size: 17) }.accessibilityLabel("Share album") } }
        .task { if tracks == nil { await load() } }
        .task(id: album.image) {
            if let found = await ArtColors.read(album.image) { withAnimation(.easeOut(duration: 0.8)) { colors = found } }
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text((album.type ?? "Album").uppercased())
            Text(album.name.uppercased()).headline(album.name.count > 40 ? 28 : album.name.count > 20 ? 36 : 44).lineLimit(4).minimumScaleFactor(0.6).padding(.top, 5)
            HStack(spacing: 0) {
                if let id = album.artistID {
                    Button { app.show(.artist(ArtistRef(id: id, name: album.artist))) } label: { RainbowText(album.artist) }.buttonStyle(Pressed())
                } else {
                    RainbowText(album.artist)
                }
                if let released = album.released { Text(" · \(released.uppercased())").foregroundStyle(.soft) }
            }
            .lineLimit(1).minimumScaleFactor(0.7).padding(.top, 8)
            if Ratings.canRate(album) { RatingRow(album: album).padding(.top, 22) }
            if isCounted {
                Rule().padding(.top, 18).padding(.bottom, 18)
                Text("TOTAL STREAMS:")
                // Discover's number shows until the album's own is in
                Text(total > 0 ? total.full : album.streams?.full ?? "counting…").figure(38).contentTransition(.numericText()).lineLimit(1).minimumScaleFactor(0.7)
                HStack(spacing: 0) {
                    Text("Spotify streams").font(.mono(13, light: true))
                    if let daily = app.daily[album.id] { Text(" · +\(daily.full) in the past day").font(.mono(13)) }
                }
                .foregroundStyle(.soft).lineLimit(1).minimumScaleFactor(0.8)
            }
            Flow {
                PlayPill(songs: tracks ?? [])
                if !isApple { SaveButton(album: album) }
                Button { Links.open(album.apple ?? AppleMusic.search(album.name, album.artist)) } label: { PillLabel("apple music", .arrow) }.buttonStyle(Pill())
                if !isApple { Button { Links.open(album.spotify) } label: { PillLabel("spotify", .arrow) }.buttonStyle(Pill()) }
            }
            .padding(.top, 20)
        }
        .padding(.horizontal, 16)
    }

    private var list: some View {
        Part(title: "Tracklist", note: isCounted ? "Tap to play. Hold for more." : "Streams aren't available for this one right now.") {
            if let tracks { SongList(songs: tracks, hasCovers: false, isOnAlbum: true) } else { Waiting() }
        }.section("Tracks")
    }

    @ViewBuilder private func stats(_ tracks: [Song]) -> some View {
        let biggest = tracks.max { ($0.streams ?? 0) < ($1.streams ?? 0) }
        let share = Int((Double(biggest?.streams ?? 0) / Double(total) * 100).rounded())
        Part {
            VStack(alignment: .leading, spacing: 18) {
                if tracks.count > 1, let biggest { stat("Biggest song", biggest.name.uppercased(), "\(share < 1 ? "Under 1" : "\(share)")% of all streams") }
                // Spotify doesn't pay a set amount per stream. Most estimates of the average fall between these.
                stat("Estimated royalties", "\(money(0.003))–\(money(0.005))", "At $0.003 to $0.005 a stream")
            }
            .padding(.horizontal, 16)
        }
    }

    private func stat(_ title: String, _ main: String, _ note: String) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text("\(title):".uppercased())
            Text(main).headline(24).lineLimit(2)
            Text(note).font(.mono(14, light: true)).foregroundStyle(.soft)
        }
        .accessibilityElement(children: .combine)
    }

    private func money(_ rate: Double) -> String {
        "$" + (Double(total) * rate).formatted(.number.notation(.compactName).precision(.significantDigits(1...2)).locale(Locale(identifier: "en_US")))
    }

    private func load() async {
        hasFailed = false
        do {
            if isApple {
                isCounted = false
                let found = try await AppleMusic.tracks(of: album)
                guard !found.isEmpty else { throw Site.Failed() }
                withAnimation { tracks = found }
                return
            }
            // Links from other screens already know most of it.
            if album.name.isEmpty || album.image == nil {
                let found = try await Site.fetchAlbum(album.id)
                album = found
            }
            do {
                let found = try await Site.fetchTracks(album)
                if album.artistID == nil { album.artistID = found.first?.artistID }
                isCounted = true
                withAnimation { tracks = found }
                if let more = try? await AppleMusic.addPreviews(to: found, on: album) { tracks = more }
            } catch is Site.Failed {
                // Without the count, there are still the songs.
                let found = try await AppleMusic.tracks(of: album)
                guard !found.isEmpty else { throw Site.Failed() }
                isCounted = album.streams != nil
                withAnimation { tracks = found }
            }
        } catch {
            if !Task.isCancelled { hasFailed = true }
        }
    }
}

struct PlayPill: View {
    let songs: [Song]
    var label = "play"
    @Environment(Player.self) private var player

    var body: some View {
        let isOn = songs.contains { player.isOn($0) }
        Button {
            if isOn { player.isPlaying ? player.pause() : player.resume() } else { player.play(songs) }
        } label: {
            PillLabel(isOn && player.isPlaying ? "pause" : label, isOn && player.isPlaying ? .pause : .play, isFirst: true)
        }
        .buttonStyle(Pill(isOn: true))
        .disabled(!songs.contains { $0.preview != nil })
    }
}
