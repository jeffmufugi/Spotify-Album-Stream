import SwiftUI

// The listener's own page. What's "for you" comes only from the artists they follow, and what's "your" is what they kept.
struct YouView: View {
    @State private var isPicking = false
    @State private var releases: [Album]?
    @State private var videos: [Site.Video] = []
    @State private var songs: [Song]?
    @State private var shown = 0 // Where the ten songs on show start
    @State private var loadedFor = ""
    @Environment(AppModel.self) private var app

    private var library: Library { app.library }
    private static let fewest = 3 // Artists, to fill the page

    var body: some View {
        let followed = library.followed
        ScrollViewReader { page in
            ScrollView {
                VStack(alignment: .leading, spacing: 26) {
                    header.id("top")
                    if followed.isEmpty || isPicking {
                        Part(big: "Who do you listen to?", note: "Pick three or more. Their new music, videos and shows land here.") { ArtistPicker() }
                    } else {
                        fresh
                        shows(followed)
                        forYou
                    }
                    saved
                    yours
                    if !followed.isEmpty, !isPicking { FriendsPart() }
                    if app.account.isAdmin {
                        Part { Button { app.show(.web("/admin")) } label: { PillLabel("admin", .arrow) }.buttonStyle(Pill()).padding(.horizontal, 16) }
                    }
                    PageEnd()
                }
            }
            .page(isPlain: followed.isEmpty || isPicking) // Its button has that spot
            .refreshable {
                try? await library.sync()
                await load(isForced: true)
            }
            .onChange(of: app.tops[.you]) { withAnimation { page.scrollTo("top", anchor: .top) } }
        }
        .overlay(alignment: .bottom) { if followed.isEmpty || isPicking { done(followed.count) } }
        .toolbarVisibility(.hidden, for: .navigationBar)
        .onChange(of: followed.isEmpty, initial: true) { if followed.isEmpty { isPicking = true } }
        .task(id: "\(followed.map(\.id).sorted())\(isPicking)") { if !isPicking { await load() } }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 0) {
            RainbowText("Your page").padding(.top, 16)
            Button { app.isSigningIn = true } label: {
                Text((library.name.isEmpty ? "What’s your name?" : library.name).uppercased()).headline(48).lineLimit(2).minimumScaleFactor(0.6).multilineTextAlignment(.leading)
            }
            .buttonStyle(Pressed()).padding(.top, 5)
            HStack(alignment: .center, spacing: 16) {
                VStack(alignment: .leading, spacing: 4) {
                    if !stats.isEmpty { Text(stats.uppercased()).lineSpacing(2) }
                    if app.account.user == nil { Text("Sign in to keep your page on every device and add friends. It's optional.").lineSpacing(3) }
                }
                Spacer(minLength: 0)
                Button(app.account.user == nil ? "sign in" : "account") { app.isSigningIn = true }.buttonStyle(Pill()).fixedSize()
            }
            .padding(.top, 12)
        }
        .padding(.horizontal, 16)
    }

    private var stats: String {
        [(library.songs.count, "song"), (library.playlists.count, "playlist"), (library.shows.count, "show"), (library.artists.count, "artist")]
            .filter { $0.0 > 0 }.map { "\($0.0) \($0.1)\($0.0 == 1 ? "" : "s")" }.joined(separator: " · ")
    }

    private func done(_ count: Int) -> some View {
        Button(count >= Self.fewest ? "show me what's new (\(count))" : "pick \(Self.fewest - count) more") { withAnimation { isPicking = false } }
            .buttonStyle(Pill(isOn: true))
            .disabled(count < Self.fewest)
            .padding(.bottom, app.player.song == nil ? 84 : 144)
            .sensoryFeedback(.selection, trigger: count)
    }

    // MARK: For you

    private var fresh: some View {
        Group {
            Part(big: "New for you", note: "The newest from the artists you follow") {
                if let releases {
                    if releases.isEmpty { Text("Nothing new in the last few months.").padding(.horizontal, 16) }
                    Shelf(items: releases) { release in
                        VStack(alignment: .leading, spacing: 4) {
                            AlbumCard(album: undated(release), width: 200)
                            if let date = release.date { Text(date, format: .dateTime.month(.abbreviated).day()).font(.mono(14, light: true)).foregroundStyle(.soft) }
                        }
                    }
                } else {
                    Waiting()
                }
            }.section("New")
            if !videos.isEmpty {
                Part(title: "Their new videos") {
                    Shelf(items: videos) { video in
                        Button { Links.open(video.url) } label: {
                            VStack(alignment: .leading, spacing: 1) {
                                Picture(url: video.image).frame(width: 280, height: 157.5)
                                    .overlay(alignment: .bottomTrailing) { IconView(.play, size: 14).frame(width: 40, height: 40).background(.white.opacity(0.9), in: .circle).padding(12) }
                                    .padding(.bottom, 8)
                                Text(video.title).lineLimit(2).multilineTextAlignment(.leading)
                                Text(video.artist).font(.mono(16, light: true)).foregroundStyle(.soft)
                            }
                            .frame(width: 280, alignment: .leading)
                        }
                        .buttonStyle(Pressed())
                    }
                }.section("Videos")
            }
        }
    }

    private func undated(_ album: Album) -> Album { var album = album; album.year = nil; return album } // Its day is under it

    private func shows(_ followed: [Artist.Face]) -> some View {
        let ids = Set(followed.map(\.id))
        let shows = (app.charts?.tours ?? []).filter { ids.contains($0.artistID ?? "") }.sorted { ($0.isNear ? 0 : 1, $0.at) < ($1.isNear ? 0 : 1, $1.at) }
        return Part(big: "Shows for you", note: shows.isEmpty ? "None of the artists you follow have shows listed right now." : "Interested? Tap + to keep a show.") {
            if !shows.isEmpty { Shelf(items: Array(shows.prefix(15))) { Poster(show: $0) } }
        }.section("Shows")
    }

    @ViewBuilder private var forYou: some View {
        if let songs, !songs.isEmpty {
            let hand = Array(songs[min(shown, songs.count - 1)...].prefix(10))
            Part(big: "Songs for you", note: "Tap to play. Hold to add one to your songs.") {
                SongList(songs: hand)
                if songs.count > 10 {
                    Button { withAnimation(.easeInOut(duration: 0.35)) { shown = shown + 20 > songs.count ? 0 : shown + 10 } } label: { PillLabel("shuffle", .shuffle, isFirst: true) }
                        .buttonStyle(Pill()).padding(.horizontal, 16).padding(.top, 14)
                }
            }.section("Songs")
        }
    }

    private func load(isForced: Bool = false) async {
        let followed = library.followed
        let key = followed.map(\.id).sorted().joined()
        guard !followed.isEmpty, isForced || key != loadedFor else { return }
        async let new = AppleMusic.newReleases(by: followed, charts: app.charts)
        async let some = AppleMusic.songs(by: followed)
        async let films = Site.fetchVideos(followed)
        let found = try? await new
        guard !Task.isCancelled else { return }
        withAnimation { releases = found ?? releases ?? [] }
        let mix = try? await some
        guard !Task.isCancelled else { return }
        withAnimation { songs = mix ?? songs; shown = 0 }
        let clips = await films
        guard !Task.isCancelled else { return }
        withAnimation { videos = clips }
        if found != nil { loadedFor = key }
    }

    // MARK: Yours

    @ViewBuilder private var saved: some View {
        let items = library.saved
        if !items.isEmpty {
            Part(big: "Saved", note: "Kept on this phone") {
                Shelf(items: items) { item in
                    Button { if let album = item.album { app.show(.album(album)) } else if let url = item.url { Links.open(url) } } label: {
                        VStack(alignment: .leading, spacing: 1) {
                            Picture(url: item.image?.cover(.large)).frame(width: ["album", "podcast"].contains(item.kind) ? 150 : 266, height: 150).padding(.bottom, 8)
                            Text(item.title).lineLimit(2).multilineTextAlignment(.leading)
                            Text(item.by.isEmpty ? item.kind.capitalized : item.by).font(.mono(16, light: true)).foregroundStyle(.soft).lineLimit(1)
                        }
                        .frame(width: ["album", "podcast"].contains(item.kind) ? 150 : 266, alignment: .leading)
                    }
                    .buttonStyle(Pressed())
                    .contextMenu { Button("Remove from saved", systemImage: "bookmark.slash", role: .destructive) { library.unsave(item.id) } }
                }
            }.section("Saved")
        }
    }

    private var yours: some View {
        Part(big: "Your library") {
            VStack(spacing: 0) {
                row("Songs", library.songs.count, .songs)
                row("Playlists", library.playlists.count, .playlists)
                row("Shows", library.shows.count, .shows)
                row("Artists", library.artists.count, .artists)
                row("History", library.plays.count, .history)
            }
        }.section("Library")
    }

    private func row(_ name: String, _ count: Int, _ part: LibraryPart) -> some View {
        NavigationLink(value: Route.library(part)) {
            VStack(spacing: 0) {
                HStack {
                    Text(name).font(.inter(22)).tracking(-0.8)
                    Spacer()
                    if count > 0 { Text("\(count)").foregroundStyle(.soft) }
                    IconView(.arrow, size: 11, weight: 1.2)
                }
                .padding(.vertical, 13)
                Rule()
            }
            .padding(.horizontal, 16).contentShape(.rect)
        }
        .buttonStyle(Pressed())
    }
}

// Faces to tap, to follow or unfollow.
struct ArtistPicker: View {
    @State private var text = ""
    @State private var others: [Artist.Face] = []
    @State private var found: [Artist.Face] = []
    @State private var start: [Artist.Face] = [] // Those they followed before, so faces stay where they are
    @Environment(AppModel.self) private var app
    private let columns = Array(repeating: GridItem(.flexible(), spacing: 8), count: 3)

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(spacing: 8) {
                TextField("Find an artist", text: $text).font(.mono(16)).autocorrectionDisabled().submitLabel(.search)
                Color.ink.frame(height: 1)
            }
            LazyVGrid(columns: columns, spacing: 8) { ForEach(faces) { face in tile(face) } }
            if faces.isEmpty { Text("No artists found.") }
        }
        .padding(.horizontal, 16)
        .onAppear { if start.isEmpty { start = app.library.followed } }
        .task(id: text) {
            found = []
            guard text.count > 1 else { return }
            if others.isEmpty { others = (try? await Site.fetchFaces()) ?? [] }
            try? await Task.sleep(for: .seconds(0.7))
            guard !Task.isCancelled, faces.count < 3 else { return }
            found = (try? await Site.search(text.lowercased()))?.artists.filter { $0.image != nil } ?? []
        }
    }

    private var faces: [Artist.Face] {
        let wanted = AppleMusic.plain(text)
        var seen = Set<String>()
        let all = start + app.library.followed.filter { mine in found.contains(mine) } + (app.charts?.known ?? [])
        if wanted.isEmpty { return Array(all.filter { seen.insert($0.id).inserted }.prefix(max(30, start.count))) }
        return Array((all + others + found).filter { AppleMusic.plain($0.name).contains(wanted) || found.contains($0) }.filter { seen.insert($0.id).inserted }.prefix(24))
    }

    private func tile(_ face: Artist.Face) -> some View {
        let isOn = app.library.isFollowing(face.id)
        return Button { app.library.toggleFollow(face) } label: {
            Picture(url: face.image).aspectRatio(1, contentMode: .fit)
                .overlay { LinearGradient(stops: [.init(color: .clear, location: 0.5), .init(color: .black.opacity(0.65), location: 1)], startPoint: .top, endPoint: .bottom) }
                .overlay { if isOn { Color.black.opacity(0.35) } }
                .overlay(alignment: .bottomLeading) { Text(face.name).font(.inter(16)).tracking(-0.5).lineLimit(2).multilineTextAlignment(.leading).foregroundStyle(.white).padding(8) }
                .overlay(alignment: .topTrailing) { if isOn { IconView(.check, size: 14, weight: 1.8).foregroundStyle(.black).frame(width: 26, height: 26).background(.white, in: .circle).padding(8) } }
        }
        .buttonStyle(Pressed())
        .sensoryFeedback(.selection, trigger: isOn)
        .accessibilityLabel(face.name)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}

// MARK: Library

enum LibraryPart: Hashable { case songs, playlists, playlist(String), shows, artists, history }

struct LibraryView: View {
    let part: LibraryPart
    @State private var isNaming = false
    @State private var name = ""
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    private var library: Library { app.library }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Text(title.uppercased()).headline(44).lineLimit(2).minimumScaleFactor(0.6).padding(.horizontal, 16)
                content
                PageEnd()
            }
            .padding(.top, 6)
        }
        .page()
        .navigationBarTitleDisplayMode(.inline)
        .alert(isNew ? "New playlist" : "Rename playlist", isPresented: $isNaming) {
            TextField("Name", text: $name)
            Button("Cancel", role: .cancel) {}
            Button("Save") {
                let name = name.trimmingCharacters(in: .whitespaces)
                if case .playlist(let id) = part { library.renamePlaylist(id, to: name) } else { library.createPlaylist(named: name.isEmpty ? nil : name) }
            }
        }
    }

    private var isNew: Bool { part == .playlists }
    private var title: String {
        switch part {
        case .songs: "Songs"
        case .playlists: "Playlists"
        case .playlist(let id): library.playlists.first { $0.id == id }?.name ?? "Playlist"
        case .shows: "Shows"
        case .artists: "Artists"
        case .history: "History"
        }
    }

    @ViewBuilder private var content: some View {
        switch part {
        case .songs: songs(library.songs, empty: "Hold any song and add it, and it's kept here.")
        case .playlist(let id):
            let playlist = library.playlists.first { $0.id == id }
            Flow {
                PlayPill(songs: playlist?.songs ?? [])
                Button { name = playlist?.name ?? ""; isNaming = true } label: { PillLabel("rename", .edit, isFirst: true) }.buttonStyle(Pill())
                Button("delete") { library.deletePlaylist(id); dismiss() }.buttonStyle(Pill())
            }
            .padding(.horizontal, 16)
            songs(playlist?.songs ?? [], empty: "Nothing here yet. Hold any song to add it.")
        case .history:
            let plays = library.history
            if plays.isEmpty { empty("Songs you play show up here.") } else {
                let counts = Dictionary(plays.map { ($0.song.id, $0.plays) }) { first, _ in first }
                SongList(songs: plays.map(\.song)) { counts[$0.id].map { "\($0) play\($0 == 1 ? "" : "s")" } }
                Button("clear history") { library.clearHistory() }.buttonStyle(Pill()).padding(.horizontal, 16)
            }
        case .playlists:
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 14), GridItem(.flexible(), spacing: 14)], alignment: .leading, spacing: 24) {
                ForEach(library.playlists.reversed()) { playlist in
                    NavigationLink(value: Route.library(.playlist(playlist.id))) {
                        VStack(alignment: .leading, spacing: 1) {
                            Tiles(images: playlist.songs.compactMap(\.image)).padding(.bottom, 8)
                            Text(playlist.name).lineLimit(1)
                            Text("\(playlist.songs.count) song\(playlist.songs.count == 1 ? "" : "s")").font(.mono(16, light: true)).foregroundStyle(.soft)
                        }
                    }
                    .buttonStyle(Pressed())
                }
                Button { name = ""; isNaming = true } label: {
                    VStack(alignment: .leading, spacing: 9) {
                        Color.ink.opacity(0.07).aspectRatio(1, contentMode: .fit).overlay { IconView(.add, size: 44, weight: 0.6) }
                        Text("New playlist")
                    }
                }
                .buttonStyle(Pressed())
            }
            .padding(.horizontal, 16)
        case .shows:
            if library.shows.isEmpty { empty("Tap + on a show you're interested in, and it waits here.") } else {
                LazyVStack(alignment: .leading, spacing: 30) { ForEach(library.shows) { Poster(show: $0) } }.padding(.horizontal, 16)
            }
        case .artists: ArtistPicker()
        }
    }

    @ViewBuilder private func songs(_ songs: [Song], empty words: String) -> some View {
        if songs.isEmpty { empty(words) } else { SongList(songs: songs) }
    }
    private func empty(_ words: String) -> some View { Text(words).lineSpacing(3).padding(.horizontal, 16) }
}

// A playlist's first four covers as one.
struct Tiles: View {
    let images: [URL]

    var body: some View {
        var seen = Set<URL>()
        let covers = images.filter { seen.insert($0).inserted }
        Group {
            if covers.count < 4 { Picture(url: covers.first?.cover(.large)) } else {
                VStack(spacing: 0) {
                    ForEach([0, 2], id: \.self) { row in HStack(spacing: 0) { ForEach(0..<2, id: \.self) { Picture(url: covers[row + $0].cover(.small)) } } }
                }
            }
        }
        .aspectRatio(1, contentMode: .fit)
    }
}

// MARK: Friends

// People who said yes to each other's link, and how close their artists are. It needs an account.
private struct FriendsPart: View {
    private struct Friend: Identifiable { var id: String; var name: String; var artists: [Artist.Face] }

    @State private var friends: [Friend]?
    @State private var invite: URL?
    @State private var hasFailed = false
    @Environment(AppModel.self) private var app

    var body: some View {
        let isIn = app.account.user != nil
        Part(big: "Friends", note: note(isIn)) {
            VStack(alignment: .leading, spacing: 22) {
                ForEach(ranked) { friend in row(friend) }
                if !isIn {
                    Button("sign in to add friends") { app.isSigningIn = true }.buttonStyle(Pill()).padding(.horizontal, 16)
                } else if let invite {
                    ShareLink(item: invite) { PillLabel("invite a friend", .share, isFirst: true) }.buttonStyle(Pill(isOn: true)).padding(.horizontal, 16)
                }
            }
        }.section("Friends")
        .task(id: app.account.user) { await load() }
    }

    private func note(_ isIn: Bool) -> String {
        if hasFailed { return "Couldn't load your friends. Try again in a moment." }
        if isIn, friends == nil { return "Loading…" }
        return "Send your link. Once they say yes, you see each other's artists and how well you match."
    }

    private var ranked: [Friend] { (friends ?? []).sorted { match($0).score > match($1).score } }

    // How close two people's artists are, from 0 to 100. The square root spreads the scores out, as even close friends share a small part.
    private func match(_ friend: Friend) -> (score: Int, shared: [Artist.Face]) {
        let mine = Set(app.library.followed.map(\.id))
        let shared = friend.artists.filter { mine.contains($0.id) }
        guard !shared.isEmpty else { return (0, []) }
        return (Int((100 * (Double(shared.count) / (Double(mine.count * friend.artists.count)).squareRoot()).squareRoot()).rounded()), shared)
    }

    private func row(_ friend: Friend) -> some View {
        let (score, shared) = match(friend)
        let faces = Array((shared + friend.artists.filter { !shared.contains($0) }).filter { $0.image != nil }.prefix(8))
        return VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text("\(score)%").figure(38)
                Text(friend.name).font(.inter(20)).tracking(-0.6).lineLimit(1)
                Spacer()
                Menu { Button("Remove \(friend.name)", systemImage: "person.badge.minus", role: .destructive) { remove(friend) } } label: { Text("•••").padding(8) }.accessibilityLabel("More for \(friend.name)")
            }
            .padding(.horizontal, 16)
            Text(shared.isEmpty ? (friend.artists.isEmpty ? "Hasn't picked any artists yet" : "No artists in common yet") : "You both follow \(shared.prefix(3).map(\.name).formatted())\(shared.count > 3 ? " and \(shared.count - 3) more" : "")")
                .padding(.horizontal, 16)
            Shelf(items: faces) { face in FaceCard(face: face).frame(width: 96) }
        }
    }

    private func load() async {
        guard app.account.user != nil else { (friends, invite, hasFailed) = (nil, nil, false); return }
        do {
            let found = try await app.account.call("my_friends").list
            friends = found.compactMap { json in
                guard let id = json.id.text else { return nil }
                return Friend(id: id, name: String((json.name.text ?? "A friend").prefix(24)), artists: json.artists.list.compactMap { ($0.value as? Entry).flatMap(Artist.Face.init) })
            }
            hasFailed = false
            if let code = try await app.account.call("my_invite", ["renew": false]).text { invite = URL(string: "\(Site.address("/friend").absoluteString)#\(code)") }
        } catch {
            if !Task.isCancelled { hasFailed = friends == nil }
        }
    }

    private func remove(_ friend: Friend) {
        Task {
            guard (try? await app.account.call("remove_friend", ["friend": friend.id])) != nil else { return }
            withAnimation { friends?.removeAll { $0.id == friend.id } }
            await load() // Removing someone ends the old link
        }
    }
}
