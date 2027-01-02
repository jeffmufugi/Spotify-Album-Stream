import SwiftUI

// An artist's photos at the end of their page and of their albums, laid out like a spread in a magazine: the wide one first, then the others in rows that fit
// together, each in its own shape. They're from the artist's Spotify page, which doesn't say what they were taken for.
struct Stills: View {
    struct Still: Identifiable {
        var id: URL
        var picture: UIImage
        var shape: CGFloat { max(0.75, picture.size.width / max(1, picture.size.height)) } // Very tall ones lose some of the bottom
    }

    let artist: String
    let stills: [Still]
    @State private var open: Still?

    private static let gap: CGFloat = 4

    // The first on its own, then pairs. When that leaves one over, it's the widest of them that gets a row to itself.
    private var rows: [[Still]] {
        guard let first = stills.first else { return [] }
        var rest = Array(stills.dropFirst()), rows = [[first]]
        if rest.count % 2 == 1, let widest = rest.indices.max(by: { rest[$0].shape < rest[$1].shape }) { rows.append([rest.remove(at: widest)]) }
        for start in stride(from: 0, to: rest.count, by: 2) { rows.append([rest[start], rest[start + 1]]) }
        return rows
    }

    var body: some View {
        Part(title: "In stills", note: "Photos from \(artist)'s Spotify page.") {
            VStack(spacing: Self.gap) {
                ForEach(rows, id: \.first!.id) { row in
                    // As high as makes them fill the width together
                    GeometryReader { place in
                        let high = place.size.height
                        HStack(spacing: Self.gap) { ForEach(row) { still in button(still).frame(width: row.count == 1 ? place.size.width : high * still.shape, height: high) } }
                    }
                    .aspectRatio(row.reduce(0) { $0 + $1.shape }, contentMode: .fit)
                    .clipped()
                }
            }
        }
        .fullScreenCover(item: $open) { StillViewer(artist: artist, stills: stills, current: $0.id) }
    }

    private func button(_ still: Still) -> some View {
        Button { open = still } label: {
            Color.clear.overlay(alignment: .top) { Image(uiImage: still.picture).resizable().scaledToFill() }.clipped().contentShape(.rect)
        }
        .buttonStyle(Pressed())
        .accessibilityLabel("Photo \((stills.firstIndex { $0.id == still.id } ?? 0) + 1) of \(stills.count), \(artist)").accessibilityHint("Opens it on the whole screen")
    }

    // The ones that could be loaded, in order
    static func load(_ links: [URL]) async -> [Still] {
        await withTaskGroup(of: (Int, Still?).self) { group in
            for (place, link) in links.enumerated() { group.addTask { (place, await Pictures.load(link).map { Still(id: link, picture: $0) }) } }
            var found: [(Int, Still)] = []
            for await (place, still) in group { if let still { found.append((place, still)) } }
            return found.sorted { $0.0 < $1.0 }.map(\.1)
        }
    }
}

// One photo at a time on black. Swipe for the next, tap to close.
private struct StillViewer: View {
    let artist: String
    let stills: [Stills.Still]
    @State var current: URL
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        TabView(selection: $current) {
            ForEach(stills) { still in
                Image(uiImage: still.picture).resizable().scaledToFit().frame(maxWidth: .infinity, maxHeight: .infinity).contentShape(.rect)
                    .onTapGesture { dismiss() }
                    .accessibilityLabel("Photo of \(artist)")
                    .tag(still.id)
            }
        }
        .tabViewStyle(.page(indexDisplayMode: stills.count > 1 ? .automatic : .never))
        .background { Color.black.ignoresSafeArea() }
        .overlay(alignment: .topTrailing) {
            Button { dismiss() } label: { IconView(.close, size: 16).foregroundStyle(.white).frame(width: 52, height: 52).contentShape(.rect) }
                .buttonStyle(Pressed()).padding(.trailing, 6).accessibilityLabel("Close")
        }
        .accessibilityAction(.escape) { dismiss() }
    }
}
