import SwiftUI

// Puts a song in the listener's library, and takes it out again.
struct AddButton: View {
    let song: Song
    var isIcon = false
    var changed: () -> Void = {}
    @Environment(AppModel.self) private var app

    var body: some View {
        let isKept = app.library.hasSong(song.id)
        Button {
            changed()
            if isKept { app.library.remove(song.id) } else { app.library.add(song) }
        } label: {
            if isIcon { IconView(isKept ? .check : .add, size: 14).frame(height: 14) } else { PillLabel(isKept ? "in your library" : "library", isKept ? .check : .add, isFirst: true) }
        }
        .buttonStyle(Pill(isOn: !isIcon && !isKept))
        .sensoryFeedback(.success, trigger: isKept) { _, isKept in isKept }
        .accessibilityLabel(isKept ? "Take \(song.name) out of your library" : "Add \(song.name) to your library")
    }
}

// Small words with a star, which lead to rating something.
struct RateLink: View {
    var text = "rate the album"
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 8) { Image(systemName: "star").font(.system(size: 13)); Text(text).underline() }.font(.mono(14)).frame(minHeight: 44).contentShape(.rect)
        }
        .buttonStyle(Pressed())
    }
}

// Stars for the album a song is on. Finding that takes a request, so it waits for a tap, unless it `isWanted` already.
struct RateSong: View {
    let song: Song
    var isWanted = false
    var hasStars = false // Empty stars to tap instead of the words
    @State private var first: Int?
    @State private var isAsked = false
    @State private var album: Album?
    @State private var problem: String?
    @Environment(AppModel.self) private var app

    var body: some View {
        let isOn = isWanted || isAsked
        VStack(alignment: .leading, spacing: 8) {
            if let album, isOn {
                RatingRow(album: album, isShort: hasStars, first: first).id(album.id).padding(.top, hasStars ? 0 : 6)
                Text("For \(album.name)").font(.mono(13, light: true)).foregroundStyle(.soft).lineLimit(1)
            } else if hasStars {
                VStack(spacing: 16) {
                    Rule()
                    HStack(spacing: 14) {
                        VStack(alignment: .leading, spacing: 3) {
                            Text(first.map(Ratings.meaning) ?? "How's the album?").font(.inter(16)).tracking(-0.5)
                            Text(problem ?? (isOn ? "finding it…" : "Tap to rate it")).font(.mono(14, light: true)).foregroundStyle(.soft)
                        }
                        .lineLimit(1).minimumScaleFactor(0.8)
                        Spacer(minLength: 0)
                        StarPicker(stars: first, isBusy: isOn && problem == nil) { stars in
                            first = stars
                            if isAsked { Task { await find() } } else { isAsked = true }
                        }
                    }
                }
            } else if let problem {
                Text(problem).font(.mono(14, light: true)).foregroundStyle(.soft).frame(minHeight: 44)
            } else if isOn {
                Text("finding the album…").font(.mono(14, light: true)).foregroundStyle(.soft).frame(minHeight: 44)
            } else {
                RateLink { isAsked = true }
            }
        }
        .task(id: isOn) { if isOn, album == nil { await find() } }
    }

    private func find() async {
        problem = nil
        do {
            var id = song.albumID
            if id == nil {
                let name = AppleMusic.base(song.name)
                id = try await Site.search("\(SongNames.short(song.name)) \(song.artist)").songs.first { $0.artistID == song.artistID && AppleMusic.base($0.name) == name }?.albumID
            }
            guard let id else { return problem = "couldn't find the album" }
            let found: Album
            if let known = app.known(id), Ratings.canRate(known) { found = known } else { found = try await Site.fetchAlbum(id) }
            guard !Task.isCancelled else { return }
            if Ratings.canRate(found) { withAnimation(.easeOut(duration: 0.3)) { album = found } } else { problem = "couldn't find the album" }
        } catch { if !Task.isCancelled { problem = "couldn't load the album" } }
    }
}
