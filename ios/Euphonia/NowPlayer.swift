import SwiftUI

// The player above the menu, like the site's. Small, it's a bar whose round end is the cover. Tapped, it grows into a
// wide panel in the same place: album covers float by behind it, and the controls are on small pieces of glass, so the
// covers between them can be tapped to play. Tapping between the covers makes it small again.
// The song's own cover leads to its album and the music apps, in both sizes.
struct NowPlayer: View {
    @Environment(Player.self) private var player
    @Environment(AppModel.self) private var app
    @State private var pull: CGFloat = 0
    @State private var hasList = false
    @State private var floating: [Song] = [] // The same ones until it closes

    private static let small: CGFloat = 52
    private static let tall: CGFloat = 324
    private static let cover: CGFloat = 132
    private static let edge: CGFloat = 12

    private var isBig: Bool { player.isOpen }

    var body: some View {
        if let song = player.song {
            VStack(spacing: 8) {
                if isBig, hasList, !player.upNext.isEmpty { UpNext { hasList = false }.transition(.offset(y: 10).combined(with: .opacity)) }
                panel(song)
            }
            .animation(.spring(duration: 0.4, bounce: 0.1), value: hasList)
            .onChange(of: isBig, initial: true) {
                if isBig { floating = FloatingCovers.find(player, app) } else { hasList = false }
            }
        }
    }

    private func panel(_ song: Song) -> some View {
        let shape = RoundedRectangle(cornerRadius: isBig ? 28 : Self.small / 2, style: .continuous)
        return ZStack(alignment: .topLeading) {
            tint
            if isBig, !floating.isEmpty {
                FloatingCovers(songs: floating) { player.isOpen = false }.transition(.opacity)
            }
            cover(song)
            if isBig {
                Deck(song: song, cover: Self.cover, edge: Self.edge, hasList: $hasList)
                    .transition(.asymmetric(insertion: .opacity.animation(.easeOut(duration: 0.25).delay(0.2)), removal: .opacity.animation(.easeOut(duration: 0.1))))
            } else {
                bar(song)
                    .transition(.asymmetric(insertion: .opacity.animation(.easeOut(duration: 0.2).delay(0.18)), removal: .opacity.animation(.easeOut(duration: 0.1))))
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: isBig ? Self.tall : Self.small, alignment: .top)
        .clipShape(shape)
        .background { Color.clear.glassEffect(.regular, in: shape) }
        .overlay { shape.strokeBorder(.white.opacity(isBig ? 0.55 : 0), lineWidth: 1).allowsHitTesting(false) }
        .shadow(color: .black.opacity(isBig ? 0.18 : 0.1), radius: isBig ? 22 : 12, y: isBig ? 12 : 6)
        .offset(y: pull)
        .simultaneousGesture(drag)
        .animation(.spring(duration: 0.5, bounce: 0.06), value: isBig)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Player")
        .accessibilityAction(.escape) { player.isOpen = false }
    }

    private var tint: some View {
        LinearGradient(stops: [.init(color: player.colors.first.opacity(0.6), location: 0), .init(color: player.colors.second.opacity(isBig ? 0.6 : 0.4), location: isBig ? 1 : 0.55), .init(color: isBig ? player.colors.second.opacity(0.6) : .white.opacity(0.2), location: 1)],
                       startPoint: .leading, endPoint: .trailing)
            .overlay { Color.white.opacity(isBig ? 0 : 0.4) } // The words are right on it
            .allowsHitTesting(false)
    }

    // One picture for both sizes, so it glides from one place to the other.
    private func cover(_ song: Song) -> some View {
        let side = isBig ? Self.cover : Self.small
        return Picture(url: song.image?.cover(.large), first: song.image?.cover(.small))
            .id(song.image).transition(.opacity)
            .frame(width: side, height: side)
            .clipShape(RoundedRectangle(cornerRadius: isBig ? 16 : side / 2, style: .continuous))
            .animation(.easeInOut(duration: 0.4), value: song.image)
            .shadow(color: .black.opacity(isBig ? 0.25 : 0), radius: 14, y: 8)
            // A tap asks where to go: its album, or the song in their own music app. On top of the picture, so that still glides.
            .overlay {
                Menu { SongLinks(song: song) } label: { Color.clear.contentShape(.rect) }
                    .menuOrder(.fixed)
                    .accessibilityLabel("Open \(song.name) in its album, Apple Music or Spotify")
            }
            .padding(isBig ? Self.edge : 0)
    }

    private func bar(_ song: Song) -> some View {
        HStack(spacing: 0) {
            Button { player.isOpen = true } label: {
                VStack(alignment: .leading, spacing: 1) {
                    Text(SongNames.short(song.name)).font(.inter(16)).tracking(-0.4).lineLimit(1)
                    SongArtists(song: song, size: 13, isLinked: false)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                .contentShape(.rect)
            }
            .accessibilityLabel("\(song.name) by \(song.artist)")
            .accessibilityHint("Opens the player")
            PlayPause(size: 15).frame(width: 42, height: 48)
            Button { player.skip(1) } label: { IconView(.next, size: 14).frame(width: 40, height: 48).contentShape(.rect) }
                .disabled(!player.hasNext).opacity(player.hasNext ? 1 : 0.35).accessibilityLabel("Next song")
            Button { player.close() } label: { IconView(.close, size: 14).frame(width: 40, height: 48).contentShape(.rect) }
                .accessibilityLabel("Stop and close the player")
        }
        .buttonStyle(Pressed())
        .foregroundStyle(.onGlass)
        .padding(.leading, Self.small + 12)
        .padding(.trailing, 8)
        .frame(height: Self.small)
        .overlay(alignment: .bottom) {
            Line(part: player.part, height: 1.5).padding(.leading, 64).padding(.trailing, 26).allowsHitTesting(false)
        }
    }

    // Up makes it big. Down makes it small, and then puts it away.
    private var drag: some Gesture {
        DragGesture(minimumDistance: 14)
            .onChanged { drag in
                guard abs(drag.translation.height) > abs(drag.translation.width) || pull != 0 else { return } // Along the song's line
                pull = drag.translation.height * (drag.translation.height < 0 ? (isBig ? 0.08 : 0.35) : 0.5)
            }
            .onEnded { drag in
                if pull != 0 {
                    if isBig { if drag.translation.height > 60 { player.isOpen = false } }
                    else if drag.translation.height < -30 { player.isOpen = true }
                    else if drag.translation.height > 45 { player.close() }
                }
                withAnimation(.spring(duration: 0.35)) { pull = 0 }
            }
    }
}

// Its album here, and where to hear all of it. Apple Music opens a song inside its album.
private struct SongLinks: View {
    let song: Song
    @Environment(AppModel.self) private var app

    var body: some View {
        if app.album(of: song) != nil { Button("Go to album", systemImage: "square.stack") { app.showAlbum(of: song) } }
        Section {
            Button("Apple Music", systemImage: "arrow.up.forward.app") { Links.open(song.apple ?? AppleMusic.search(song.name, song.artist)) }
            if let spotify = song.spotify { Button("Spotify", systemImage: "arrow.up.forward.app") { Links.open(spotify) } }
        }
        if let link = song.apple ?? song.spotify { Section { ShareLink(item: link) { Label("Share song", systemImage: "square.and.arrow.up") } } }
    }
}

// MARK: The controls

private struct Deck: View {
    let song: Song
    let cover: CGFloat
    let edge: CGFloat
    @Binding var hasList: Bool
    @Environment(Player.self) private var player
    @Environment(AppModel.self) private var app
    @State private var dragged: Double?

    var body: some View {
        VStack(spacing: 8) {
            HStack { Spacer(minLength: cover + 8); side }
            Spacer(minLength: 0)
            HStack(spacing: 8) {
                title
                Spacer(minLength: 0)
                full
            }
            seek
            controls
        }
        .padding(edge)
        .buttonStyle(Pressed())
        .foregroundStyle(.onGlass)
    }

    private var title: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(SongNames.short(song.name)).font(.inter(18)).tracking(-0.5).lineLimit(1).accessibilityAddTraits(.isHeader)
            SongArtists(song: song, size: 14)
        }
        .padding(.horizontal, 18)
        .frame(height: 52)
        .modifier(Pane())
    }

    private var side: some View {
        let isKept = app.library.hasSong(song.id)
        return HStack(spacing: 0) {
            Button { isKept ? app.library.remove(song.id) : app.library.add(song) } label: { icon(isKept ? .check : .add) }
                .sensoryFeedback(.success, trigger: isKept)
                .accessibilityLabel(isKept ? "Remove from your songs" : "Add to your songs")
            Button { hasList.toggle() } label: { icon(.list, isOn: hasList) }
                .disabled(player.upNext.isEmpty).opacity(player.upNext.isEmpty ? 0.35 : 1)
                .accessibilityLabel("Up next").accessibilityAddTraits(hasList ? .isSelected : [])
            Button { player.isOpen = false } label: { icon(.down) }.accessibilityLabel("Make the player small")
        }
        .padding(.horizontal, 6)
        .modifier(Pane())
    }

    private func icon(_ icon: Icon, isOn: Bool = false) -> some View {
        IconView(icon, size: 16).frame(width: 40, height: 44).overlay(alignment: .bottom) { Dot(isOn: isOn) }.contentShape(.rect)
    }

    private var full: some View {
        Menu {
            SongLinks(song: song)
        } label: {
            HStack(spacing: 8) { Text("open in").font(.mono(15)); IconView(.arrow, size: 10, weight: 1.2) }
                .foregroundStyle(.onGlass).padding(.horizontal, 16).frame(height: 44).contentShape(.capsule)
        }
        .menuOrder(.fixed) // It opens upward, which would turn the list around
        .fixedSize()
        .modifier(Pane())
    }

    private var seek: some View {
        HStack(spacing: 12) {
            Text(clock((dragged ?? player.part) * player.length))
            GeometryReader { place in
                Line(part: dragged ?? player.part, height: dragged == nil ? 2 : 5)
                    .frame(maxHeight: .infinity)
                    .contentShape(.rect)
                    .highPriorityGesture(
                        DragGesture(minimumDistance: 0)
                            .onChanged { dragged = min(max($0.location.x / place.size.width, 0), 0.995) }
                            .onEnded { _ in
                                if let dragged { player.seek(to: dragged * player.length) }
                                dragged = nil
                            }
                    )
                    .animation(.easeOut(duration: 0.2), value: dragged == nil)
            }
            Text(clock(player.length))
        }
        .font(.mono(14))
        .padding(.horizontal, 16)
        .frame(height: 36)
        .modifier(Pane())
        .sensoryFeedback(.selection, trigger: dragged == nil)
        .accessibilityElement()
        .accessibilityLabel("Place in the song")
        .accessibilityValue("\(clock(player.time)) of \(clock(player.length))")
        .accessibilityAdjustableAction { player.seek(to: min(max(player.time + ($0 == .increment ? 5 : -5), 0), player.length - 0.5)) }
    }

    private var controls: some View {
        HStack(spacing: 0) {
            small(.shuffle, "Shuffle", isOn: player.isShuffled) { player.shuffle() }.disabled(!player.canShuffle)
            Spacer()
            Button { player.skip(-1) } label: { IconView(.back, size: 18).frame(width: 52, height: 52).contentShape(.rect) }.accessibilityLabel("Previous song")
            Spacer()
            PlayPause(size: 25).frame(width: 60, height: 52)
            Spacer()
            Button { player.skip(1) } label: { IconView(.next, size: 18).frame(width: 52, height: 52).contentShape(.rect) }
                .disabled(!player.hasNext).opacity(player.hasNext ? 1 : 0.35).accessibilityLabel("Next song")
            Spacer()
            small(.again, ["off": "Repeat is off", "all": "Repeating all of them", "one": "Repeating this song"][player.repeats.rawValue]!, isOn: player.repeats != .off) { player.changeRepeat() }
                .overlay { if player.repeats == .one { Text("1").font(.system(size: 7, weight: .bold)).allowsHitTesting(false) } }
        }
        .padding(.horizontal, 10)
        .frame(height: 52)
        .modifier(Pane())
    }

    // Quieter than the rest until it's on
    private func small(_ icon: Icon, _ label: String, isOn: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            IconView(icon, size: 16).opacity(isOn ? 1 : 0.7).frame(width: 44, height: 52).overlay(alignment: .bottom) { Dot(isOn: isOn).padding(.bottom, 4) }.contentShape(.rect)
        }
        .accessibilityLabel(label)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }

    private func clock(_ seconds: Double) -> String { String(format: "%d:%02d", Int(seconds) / 60, Int(seconds) % 60) }
}

private struct Dot: View {
    let isOn: Bool
    var body: some View { Circle().frame(width: 3, height: 3).opacity(isOn ? 0.8 : 0).padding(.bottom, 6) }
}

// One piece of clear glass. The white keeps the words readable over dark covers.
struct Pane: ViewModifier {
    func body(content: Content) -> some View {
        content
            .background { Capsule().fill(LinearGradient(colors: [.white.opacity(0.58), .white.opacity(0.46)], startPoint: .top, endPoint: .bottom)) }
            .glassEffect(.clear, in: .capsule)
    }
}

private struct UpNext: View {
    let close: () -> Void
    @Environment(Player.self) private var player

    var body: some View {
        let songs = Array(player.upNext.prefix(30))
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("Up next").font(.inter(20)).tracking(-0.7).accessibilityAddTraits(.isHeader)
                Spacer()
                Button(action: close) { IconView(.close, size: 15).frame(width: 44, height: 44).contentShape(.rect) }.offset(x: 14).accessibilityLabel("Close the list")
            }
            .padding(.leading, 20).padding(.trailing, 20).padding(.top, 8)
            ScrollView {
                LazyVStack(spacing: 0) {
                    ForEach(songs) { song in
                        Button { player.toggle(song, in: nil) } label: {
                            HStack(spacing: 12) {
                                Picture(url: song.image?.cover(.small)).frame(width: 40, height: 40)
                                VStack(alignment: .leading, spacing: 1) {
                                    Text(song.name).font(.mono(15))
                                    Text(song.artist).font(.mono(14)).foregroundStyle(.onGlass.opacity(0.75))
                                }
                                .lineLimit(1)
                                Spacer(minLength: 0)
                            }
                            .frame(height: 52).padding(.horizontal, 20).contentShape(.rect)
                        }
                    }
                }
                .padding(.bottom, 12)
            }
            .scrollIndicators(.hidden)
            .frame(maxHeight: min(CGFloat(songs.count) * 52 + 12, 272))
        }
        .buttonStyle(Pressed())
        .foregroundStyle(.onGlass)
        .background { RoundedRectangle(cornerRadius: 24, style: .continuous).fill(.white.opacity(0.55)) }
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        .glassEffect(.regular, in: .rect(cornerRadius: 24))
        .shadow(color: .black.opacity(0.12), radius: 18, y: 8)
    }
}

// MARK: The covers floating by

// They go by in columns, each a little out of step with the next. Every column holds the same sizes in another order,
// so the gaps stay even and the columns repeat together (see floatSpots.js). Measured in hundredths of the picture.
private struct FloatingCovers: View {
    let songs: [Song]
    let close: () -> Void
    @Environment(Player.self) private var player
    @Environment(\.accessibilityReduceMotion) private var isStill
    @State private var began = Date.now

    private struct Spot { let left, top, size: Double }
    private static let spots: [Spot] = {
        let columns: [([Double], Double)] = [([22, 18, 21, 19], 0), ([19, 21, 18, 22], -13), ([21, 19, 22, 18], -5), ([18, 22, 19, 21], -15)]
        return (0..<8).flatMap { column in
            let (sizes, start) = columns[column % 4]
            return sizes.indices.map { row in
                Spot(left: Double(column) * 25 + (25 - sizes[row]) / 2, top: start + sizes[..<row].reduce(0) { $0 + $1 + 5 }, size: sizes[row])
            }
        }
    }()
    private static let turn = 70.0 // Seconds until they're back where they began

    var body: some View {
        GeometryReader { place in
            let unit = max(place.size.width * 0.0053, 3.82)
            let left = place.size.width / 2 - unit * 100
            // By the clock, so it's known where each cover is when one is tapped.
            TimelineView(.animation(minimumInterval: 1 / 30, paused: isStill)) { now in
                ZStack(alignment: .topLeading) {
                    ForEach(Self.spots.indices, id: \.self) { index in
                        let spot = Self.spots[index]
                        let x = left + spot.left * unit
                        if x < place.size.width, x + spot.size * unit > 0 {
                            ForEach([0.0, 100], id: \.self) { below in
                                Picture(url: song(index).image?.cover(.small))
                                    .frame(width: spot.size * unit, height: spot.size * unit)
                                    .offset(x: x, y: (spot.top + below) * unit)
                            }
                        }
                    }
                }
                .frame(width: place.size.width, height: unit * 200, alignment: .topLeading)
                .offset(y: -moved(now.date) * unit)
            }
            // While a song plays the others go quiet, and its colors come through them.
            .grayscale(player.isPlaying ? 1 : 0)
            .opacity(player.isPlaying ? 0.85 : 1)
            .overlay {
                LinearGradient(colors: [player.colors.first, player.colors.second], startPoint: .leading, endPoint: .trailing)
                    .blendMode(.multiply).opacity(player.isPlaying ? 0.55 : 0)
            }
            .animation(.easeInOut(duration: 0.6), value: player.isPlaying)
            .frame(width: place.size.width, height: place.size.height, alignment: .top)
            .clipped()
            .contentShape(.rect)
            .onTapGesture { point in
                let down = point.y / unit + moved(.now), across = (point.x - left) / unit
                let hit = Self.spots.indices.first { index in
                    let spot = Self.spots[index]
                    return [0.0, 100].contains { across >= spot.left && across <= spot.left + spot.size && down >= spot.top + $0 && down <= spot.top + $0 + spot.size }
                }
                if let hit { play(song(hit)) } else { close() }
            }
        }
        .accessibilityHidden(true) // The buttons do all of this too
    }

    // The first songs go in the middle, as a phone only shows the columns there.
    private func song(_ spot: Int) -> Song { songs[([6, 4, 2, 0, 1, 3, 5, 7][spot / 4] * 4 + spot % 4) % songs.count] }
    private func moved(_ now: Date) -> Double { isStill ? 0 : (now.timeIntervalSince(began) / Self.turn).truncatingRemainder(dividingBy: 1) * 100 }
    private func play(_ song: Song) { player.toggle(song, in: player.queue.contains { $0.id == song.id } ? nil : songs) }

    // Covers from the queue, then popular songs in a new order each time. One of each cover, and everyone's first song
    // before anyone's second, so no artist fills the panel.
    static func find(_ player: Player, _ app: AppModel) -> [Song] {
        var covers = Set([player.song?.image?.cover(.small)]), turns: [String: Int] = [:]
        let all = (player.queue + (app.charts?.songs.shuffled() ?? [])).filter { $0.preview != nil && $0.image != nil }
        let taken = all.map { song in
            turns[song.artist, default: 0] += 1
            return (song, turns[song.artist]!)
        }
        let ordered = taken.enumerated().sorted { ($0.element.1, $0.offset) < ($1.element.1, $1.offset) }.map(\.element.0)
        return Array(ordered.filter { covers.insert($0.image?.cover(.small)).inserted }.prefix(spots.count))
    }
}

// MARK: Names

// Who a song is by. With guests on it, the names take turns, fading from one to the next.
struct SongArtists: View {
    let song: Song
    let size: CGFloat
    var isLinked = true
    @Environment(AppModel.self) private var app
    @Environment(\.accessibilityReduceMotion) private var isStill
    @State private var turn = 0

    var body: some View {
        let guests = SongNames.guests(song.name, by: song.artist)
        Group {
            if guests.isEmpty || isStill {
                name(([song.artist] + guests).joined(separator: ", "))
            } else {
                // All on top of each other, so the room they take stays the same.
                ZStack(alignment: .leading) {
                    ForEach(Array(([song.artist] + guests.map { "feat. \($0)" }).enumerated()), id: \.offset) { index, text in
                        name(text).opacity(index == turn ? 1 : 0)
                    }
                }
                .animation(.easeInOut(duration: 0.6), value: turn)
                .task(id: song.id) {
                    turn = 0
                    while !Task.isCancelled {
                        try? await Task.sleep(for: .seconds(3.2))
                        if !Task.isCancelled { turn = (turn + 1) % (guests.count + 1) }
                    }
                }
            }
        }
        .accessibilityElement()
        .accessibilityLabel(([song.artist] + guests).joined(separator: ", "))
        .accessibilityAddTraits(isLinked && song.artistID != nil ? .isButton : [])
        .contentShape(.rect)
        .gesture(TapGesture().onEnded { if let id = song.artistID { app.show(.artist(ArtistRef(id: id, name: song.artist))) } }, isEnabled: isLinked && song.artistID != nil)
    }

    private func name(_ text: String) -> some View { Text(text).font(.mono(size)).lineLimit(1) }
}

// What a song's title says besides its name: "Title (feat. A & B) [From a film]". The same as the site's songNames.js.
enum SongNames {
    private static func find(_ title: String) -> (all: Range<String.Index>, names: String)? {
        // "(With You)" is part of a name. "(with SZA)" is a guest.
        if let found = title.firstMatch(of: #/\s*[(\[](?:(?:feat|ft|featuring)\b\.?|with\b)\s+([^)\]]+)[)\]]/#.ignoresCase()), !found.0.contains(#/^\s*[(\[]With/#) {
            return (found.range, String(found.1))
        }
        return title.firstMatch(of: #/\s+(?:feat|ft)\b\.?\s+(.+)$/#.ignoresCase()).map { ($0.range, String($0.1)) }
    }

    // Just the song's own name
    static func short(_ title: String) -> String {
        var name = title
        if let found = find(title) { name.removeSubrange(found.all) }
        name = name.replacing(#/\s+(?:[(\[]|[-–] )from\b.*$/#.ignoresCase(), with: "").trimmingCharacters(in: .whitespaces)
        return name.isEmpty ? title : name
    }

    // Everyone else on it. "The" never starts a new guest, as in "Tyler, The Creator".
    static func guests(_ title: String, by artist: String) -> [String] {
        guard let found = find(title) else { return [] }
        return found.names.split(separator: #/\s*,\s*(?:&\s+|and\s+)?(?!\s*the\b)|\s+(?:&|and)\s+(?!\s*the\b)/#.ignoresCase())
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty && !artist.localizedCaseInsensitiveContains($0) }
    }
}
