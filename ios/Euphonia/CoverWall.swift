import SwiftUI

// An album whose first week at No. 1 in the US was in the past year.
struct BigWeek: Identifiable {
    var album: Album
    var units: Int // What it sold that week, sales and streams counted together
    var weeks: Int // At No. 1, all added up
    var id: String { album.id }

    // The two biggest weeks that its own still beats when they're added up (albumSales.js).
    func beats(_ all: [BigWeek]) -> String? {
        let others = all.filter { $0.units < units }
        var best: (sum: Int, names: String)?
        for (at, one) in others.enumerated() {
            for two in others[(at + 1)...] where one.units + two.units < units && one.units + two.units > best?.sum ?? 0 {
                best = (one.units + two.units, "“\(one.title)” and “\(two.title)”")
            }
        }
        return best.map { "More than \($0.names) put together." }
    }

    var title: String { album.name.replacing(#/\s*\([^)]*(deluxe|edition)[^)]*\)$/#.ignoresCase(), with: "") }
}

// Lays covers out without gaps, each with an area as big as its number, and as close to square as can be (wall.js).
private enum Wall {
    private static func worst(_ row: [Double], _ side: Double) -> Double {
        let sum = row.reduce(0, +)
        return row.map { max(side * side * $0 / (sum * sum), sum * sum / (side * side * $0)) }.max() ?? 0
    }

    // In parts of a wall that's `aspect` wide and 1 tall
    static func layOut(_ values: [Double], _ aspect: Double) -> [CGRect] {
        let scale = aspect / values.reduce(0, +), areas = values.map { $0 * scale }
        var tiles: [CGRect] = [], left = CGRect(x: 0, y: 0, width: aspect, height: 1), at = 0
        while at < areas.count {
            let side = min(left.width, left.height)
            var row = [areas[at]]
            while at + row.count < areas.count, worst(row + [areas[at + row.count]], side) <= worst(row, side) { row.append(areas[at + row.count]) }
            let depth = row.reduce(0, +) / side, isColumn = left.width >= left.height
            var along = 0.0
            for area in row {
                let length = area / depth
                tiles.append(isColumn ? CGRect(x: left.minX, y: left.minY + along, width: depth, height: length) : CGRect(x: left.minX + along, y: left.minY, width: length, height: depth))
                along += length
            }
            left = isColumn ? CGRect(x: left.minX + depth, y: left.minY, width: left.width - depth, height: left.height) : CGRect(x: left.minX, y: left.minY + depth, width: left.width, height: left.height - depth)
            at += row.count
        }
        return tiles
    }

    // The shape for a phone that leaves the covers the squarest
    static func best(_ values: [Double]) -> (aspect: Double, tiles: [CGRect]) {
        stride(from: 0.74, through: 0.92, by: 0.01).map { aspect in (aspect, layOut(values, aspect)) }
            .min { a, b in squareness(a.1) < squareness(b.1) } ?? (0.8, [])
    }
    private static func squareness(_ tiles: [CGRect]) -> Double { tiles.map { max($0.width / $0.height, $0.height / $0.width) }.max() ?? 0 }
}

// The year's No. 1 albums as one wall of covers, each as big as what it sold. The slider goes from the biggest down, and a tap brings one
// forward and plays it.
struct CoverWall: View {
    private let weeks: [BigWeek]
    private let wall: (aspect: Double, tiles: [CGRect])
    @State private var picked: String?
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player

    init(weeks: [BigWeek]) {
        self.weeks = weeks
        wall = Wall.best(weeks.map { Double($0.units) })
    }

    var body: some View {
        if let week = weeks.first(where: { $0.id == picked }) ?? weeks.first {
            VStack(alignment: .leading, spacing: 0) {
                heading(week).padding(.bottom, 12) // Above the wall, so a tap and its answer are on one screen
                covers(week)
                if weeks.count > 1 {
                    Ruler(values: Array(1...weeks.count), value: (weeks.firstIndex { $0.id == week.id } ?? 0) + 1, name: "Biggest week", loops: true) { if weeks.indices.contains($0 - 1) { picked = weeks[$0 - 1].id } }
                        .id(weeks.count).padding(.horizontal, -16).padding(.top, 12)
                }
                about(week).padding(.top, 12)
            }
            .padding(.horizontal, 16)
            .sensoryFeedback(.selection, trigger: picked)
            .task(id: week.id) { await follow(week) }
            .onChange(of: player.song?.id) { if let next = weeks.first(where: { $0.album.song.map(player.isOn) == true }), next.id != week.id { withAnimation(.snappy(duration: 0.3)) { picked = next.id } } }
        }
    }

    private func isPlaying(_ week: BigWeek) -> Bool { week.album.song.map { player.isOn($0) && player.isPlaying } ?? false }
    private func play(_ week: BigWeek) { if let song = week.album.song { player.toggle(song, in: weeks.compactMap(\.album.song)) } }

    // Once one of these plays, the music comes along
    private func follow(_ week: BigWeek) async {
        guard let song = week.album.song, player.isPlaying, !player.isOn(song), weeks.contains(where: { $0.album.song.map(player.isOn) == true }) else { return }
        guard (try? await Task.sleep(for: .seconds(0.4))) != nil else { return } // Not for each one they slide past
        if player.isPlaying, !player.isOn(song) { play(week) }
    }

    private func covers(_ open: BigWeek) -> some View {
        Color.clear.aspectRatio(wall.aspect, contentMode: .fit).overlay {
            GeometryReader { box in
                let scale = box.size.height
                ForEach(Array(zip(weeks, wall.tiles)), id: \.0.id) { week, tile in
                    let isOpen = week.id == open.id
                    Button {
                        let wasOpen = isOpen
                        withAnimation(.snappy(duration: 0.3)) { picked = week.id }
                        if wasOpen || !isPlaying(week) { play(week) } // One that's already on only comes forward
                    } label: {
                        Picture(url: week.album.image?.cover(tile.width * scale > 120 ? .large : .small))
                            .overlay { if isOpen { Rectangle().strokeBorder(.white, lineWidth: 3).padding(3).overlay { Rectangle().strokeBorder(Color.ink, lineWidth: 3) } } }
                            .overlay(alignment: .bottomTrailing) {
                                if isPlaying(week) { GlassPlay(isPlaying: true, size: 26).padding(6) }
                            }
                            .contentShape(.rect)
                    }
                    .buttonStyle(Pressed())
                    .frame(width: tile.width * scale - 2, height: tile.height * scale - 2)
                    .offset(x: tile.minX * scale + 1, y: tile.minY * scale + 1)
                    .accessibilityLabel("\(week.title) by \(week.album.artist): \(week.units.full) in a week. \(isPlaying(week) ? "Pause" : "Play")")
                    .accessibilityAddTraits(isOpen ? .isSelected : [])
                }
            }
        }
    }

    // These take the same room for each album, so the wall stays where it is
    private func heading(_ week: BigWeek) -> some View {
        HStack(alignment: .bottom, spacing: 14) {
            VStack(alignment: .leading, spacing: 3) {
                Button { app.show(.album(week.album)) } label: { Text(week.title).font(.inter(22)).tracking(-0.7).lineLimit(1).minimumScaleFactor(0.7).contentShape(.rect) }.buttonStyle(Pressed())
                Button { if let id = week.album.artistID { app.show(.artist(ArtistRef(id: id, name: week.album.artist))) } } label: { RainbowText(week.album.artist).font(.mono(14)).lineLimit(1) }.buttonStyle(Pressed())
            }
            Spacer(minLength: 0)
            VStack(alignment: .trailing, spacing: 1) {
                Text(week.units.full).figure(34).contentTransition(.numericText(value: Double(week.units)))
                Text("in a week · \(week.weeks) wk\(week.weeks == 1 ? "" : "s") at No. 1").font(.mono(13, light: true)).foregroundStyle(.soft)
                    .accessibilityLabel("in a week, \(week.weeks) week\(week.weeks == 1 ? "" : "s") at number 1")
            }
            .lineLimit(1).fixedSize()
        }
        .frame(height: 60, alignment: .bottom)
    }

    private func about(_ week: BigWeek) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 8) {
                if week.album.song != nil { Button { play(week) } label: { PillLabel(isPlaying(week) ? "pause" : "play", isPlaying(week) ? .pause : .play, isFirst: true) }.buttonStyle(Pill(isOn: true)) }
                SaveButton(album: week.album)
            }
            Text(week.beats(weeks) ?? " ").font(.mono(14, light: true)).foregroundStyle(.soft).lineLimit(2, reservesSpace: true).minimumScaleFactor(0.85).padding(.top, 12).padding(.bottom, 14)
            if Ratings.canRate(week.album) { RatingRow(album: week.album).id(week.id) }
        }
    }
}
