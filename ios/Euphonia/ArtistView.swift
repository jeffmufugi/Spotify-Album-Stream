import SwiftUI

struct ArtistView: View {
    let ref: ArtistRef
    @State private var artist: Artist?
    @State private var all: [Album]?
    @State private var hasFailed = false
    @State private var isLoadingAll = false
    @State private var colors: ArtColors?
    @State private var stills: [Stills.Still] = []
    @Environment(AppModel.self) private var app

    private var isFollowed: Bool { app.library.isFollowing(ref.id) }

    var body: some View {
        ScrollView {
            if let artist {
                VStack(alignment: .leading, spacing: 24) {
                    Picture(url: artist.image?.cover(.hero), first: artist.image)
                        .aspectRatio(1, contentMode: .fit).id("top")
                        .overlay(alignment: .bottomTrailing) { if !artist.songs.isEmpty { PlayAll(songs: artist.songs, name: artist.name) } }
                    header(artist).background(alignment: .top) { Glow(colors: colors).padding(.top, -24) }
                    if !artist.songs.isEmpty {
                        Part(title: "Top songs", note: "Tap to play. Hold for more.") { SongList(songs: Array(artist.songs.prefix(10)), isOnArtist: true) }.section("Top songs")
                    }
                    if let latest = artist.latest {
                        Part(title: "Latest release") {
                            NavigationLink(value: Route.album(latest)) {
                                HStack(spacing: 14) {
                                    Picture(url: latest.image).frame(width: 96, height: 96)
                                    VStack(alignment: .leading, spacing: 3) {
                                        Text(latest.name).font(.inter(20)).tracking(-0.6).lineLimit(2)
                                        Text([latest.type?.capitalized, latest.released].compactMap { $0 }.joined(separator: " · ")).font(.mono(15, light: true)).foregroundStyle(.soft)
                                    }
                                    .multilineTextAlignment(.leading)
                                    Spacer(minLength: 0)
                                    IconView(.arrow, size: 12, weight: 1.2)
                                }
                                .padding(.horizontal, 16).contentShape(.rect)
                            }
                            .buttonStyle(Pressed())
                        }.section("Latest")
                    }
                    if !shows.isEmpty { Part(big: "On tour", note: "Tap + to keep a show.") { Shelf(items: shows) { Poster(show: $0, isOnArtist: true) } }.section("Tour") }
                    if !artist.albums.isEmpty { albums(artist) }
                    if !stills.isEmpty { Stills(artist: artist.name, stills: stills).section("Stills").transition(.opacity) }
                    PageEnd()
                }
            } else if hasFailed {
                Problem(text: "Couldn't load \(ref.name ?? "this artist")") { Task { await load() } }.padding(.top, 20)
            } else {
                Waiting().padding(.top, 20)
            }
        }
        .page(cover: artist == nil ? 0 : 390)
        .ignoresSafeArea(edges: artist == nil ? [] : .top)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { ShareLink(item: Site.address("/artistinfo?id=\(ref.id)")) { IconView(.share, size: 17) }.accessibilityLabel("Share artist") } }
        .task { if artist == nil { await load() } }
        .task(id: artist?.photos) {
            guard let photos = artist?.photos, !photos.isEmpty else { return }
            let found = await Stills.load(photos)
            if !Task.isCancelled { withAnimation(.easeOut(duration: 0.3)) { stills = found } }
        }
        .task(id: artist?.image) {
            if let found = await ArtColors.read(artist?.image) { withAnimation(.easeOut(duration: 0.8)) { colors = found } }
        }
    }

    private var shows: [Show] { app.charts?.shows(of: ref.id) ?? [] }

    private func header(_ artist: Artist) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            RainbowText("Artist")
            Text(artist.name.uppercased()).headline(artist.name.count > 16 ? 38 : 48).lineLimit(3).minimumScaleFactor(0.6).padding(.top, 5)
            if let listeners = artist.listeners, listeners > 0 {
                Rule().padding(.top, 20).padding(.bottom, 18)
                Text("MONTHLY LISTENERS:")
                Text(listeners.full).figure(38).lineLimit(1)
                Text("on Spotify").font(.mono(14, light: true)).foregroundStyle(.soft)
            }
            if artist.isPartial {
                Text("Some details aren't available right now, so this shows what's on the charts and Apple Music.").font(.mono(14, light: true)).foregroundStyle(.soft).padding(.top, 14)
            }
            Flow {
                Button { app.library.toggleFollow(Artist.Face(id: ref.id, name: artist.name, image: artist.image)) } label: { Text(isFollowed ? "following" : "+ follow") }
                    .buttonStyle(Pill(isOn: isFollowed)).sensoryFeedback(.success, trigger: isFollowed)
                    .accessibilityLabel(isFollowed ? "Unfollow \(artist.name)" : "Follow \(artist.name)")
                Button { app.versus(ArtistRef(id: ref.id, name: artist.name)) } label: { PillLabel("versus…", .arrow) }.buttonStyle(Pill())
                Button { app.show(.web("/artistinfo?id=\(ref.id)")) } label: { PillLabel("videos", .arrow) }.buttonStyle(Pill())
            }
            .padding(.top, 20)
        }
        .padding(.horizontal, 16)
    }

    private func albums(_ artist: Artist) -> some View {
        Part(title: "Albums") {
            Shelf(items: all ?? artist.albums) { AlbumCard(album: $0, isOnArtist: true) }
            if all == nil, artist.albumCount > artist.albums.count {
                Button(isLoadingAll ? "loading…" : "show all \(artist.albumCount) albums") {
                    isLoadingAll = true
                    Task {
                        all = try? await Site.fetchAllAlbums(artist)
                        isLoadingAll = false
                    }
                }
                .buttonStyle(Pill()).disabled(isLoadingAll).padding(16)
            }
        }.section("Albums")
    }

    private func load() async {
        hasFailed = false
        do {
            var found: Artist
            do { found = try await Site.fetchArtist(ref) } catch is Site.Failed { found = try await Site.partialArtist(ref, charts: app.charts) }
            withAnimation { artist = found }
            if let songs = try? await AppleMusic.addPreviews(to: found.songs, by: found.name) { found.songs = songs }
            artist = found
        } catch {
            if !Task.isCancelled { hasFailed = true }
        }
    }
}
