import SwiftUI

// What to watch: a few videos, and the one to start with.
struct Watching: Identifiable {
    let id = UUID()
    let clips: [Clip]
    let first: String
}

// A video as wide as the screen, with the others floating by around it, like the covers around the big music player. They
// go quiet and take on the video's colors. A tap on one plays it, and the space between them closes it. Nothing is ever
// over the video itself, as YouTube asks. The same as the site's (VideoPlayer.jsx).
struct VideoPlayer: View {
    let clips: [Clip]
    @State private var index: Int
    @State private var from: CGRect? // Where the still was that they tapped
    @State private var colors = ArtColors.plain
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var isStill

    init(_ watching: Watching) {
        clips = watching.clips
        _index = State(initialValue: watching.clips.firstIndex { $0.id == watching.first } ?? 0)
    }

    private var clip: Clip { clips[index] }

    var body: some View {
        GeometryReader { place in
            // All the width there is, with room for the words on a wide screen.
            let width = min(place.size.width - 12, max(0, place.size.height - 220) * 16 / 9)
            ZStack {
                FloatingStills(clips: clips, colors: colors) { next, still in play(next, from: still) } close: { dismiss() }
                    .ignoresSafeArea(edges: .bottom)
                VStack(spacing: 10) {
                    screen(width)
                    words.frame(width: width)
                    controls.frame(width: width)
                }
            }
            .frame(width: place.size.width, height: place.size.height)
            .coordinateSpace(.named("room"))
        }
        .background { LinearGradient(colors: [colors.first, colors.second], startPoint: .leading, endPoint: .trailing).ignoresSafeArea() }
        .foregroundStyle(.onGlass)
        .presentationBackground(Color.paper).presentationDragIndicator(.hidden)
        .onAppear { app.player.makeWay() } // Not two sounds at once
        .task(id: clip.id) {
            guard let found = await ArtColors.read(YouTube.small(clip.id)), !Task.isCancelled else { return }
            withAnimation(.easeInOut(duration: 0.8)) { colors = found }
        }
    }

    private func screen(_ width: CGFloat) -> some View {
        ZStack {
            if let film = clip.film16x9 {
                Screen(url: film.player, still: film.still, isOn: true)
                    .clipShape(.rect(cornerRadius: 18, style: .continuous))
                    .id(clip.id)
                    .transition(.asymmetric(insertion: from.map { .modifier(active: Flight(from: $0), identity: Flight(from: nil)) } ?? .opacity, removal: .opacity))
            }
        }
        .frame(width: width, height: width * 9 / 16)
        .shadow(color: .black.opacity(0.4), radius: 24, y: 12)
        .zIndex(1)
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(clip.title).font(.inter(18)).tracking(-0.5).lineLimit(2)
            Text(clip.byline).font(.mono(14)).lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 26).padding(.vertical, 10)
        .modifier(Pane())
        .contentShape(.capsule)
        .gesture(swipe)
    }

    private var controls: some View {
        HStack(spacing: 0) {
            arrow(-1, .left, "Previous video")
            Text("\(index + 1)/\(clips.count)").font(.mono(15)).monospacedDigit().accessibilityLabel("\(index + 1) of \(clips.count)")
            arrow(1, .right, "Next video")
            Spacer()
            let isKept = app.library.isSaved(.clip(clip))
            Button { app.library.toggle(.clip(clip)) } label: { spot(IconView(.bookmark, size: 16, isFilled: isKept)) }
                .sensoryFeedback(.success, trigger: isKept).accessibilityLabel(isKept ? "Remove from saved" : "Save for later")
            ShareLink(item: clip.url) { spot(IconView(.share, size: 17)) }.accessibilityLabel("Share")
            Button { dismiss() } label: { spot(IconView(.close, size: 17)) }.accessibilityLabel("Close")
        }
        .buttonStyle(Pressed())
        .padding(.horizontal, 8).frame(height: 54)
        .modifier(Pane())
        .contentShape(.capsule)
        .gesture(swipe)
    }

    private func spot(_ icon: IconView) -> some View { icon.frame(width: 46, height: 50).contentShape(.rect) }

    private func arrow(_ step: Int, _ icon: Icon, _ label: String) -> some View {
        let isOff = !clips.indices.contains(index + step)
        return Button { play(index + step) } label: { spot(IconView(icon, size: 16)) }
            .disabled(isOff).opacity(isOff ? 0.25 : 1).accessibilityLabel(label)
    }

    // YouTube's player keeps swipes to itself, so they're on the glass under it.
    private var swipe: Swipe {
        Swipe { _ in } onEnd: { x, speed in if abs(x) > 60 || abs(speed) > 500 && abs(x) > 20 { play(index + (x < 0 ? 1 : -1)) } }
    }

    private func play(_ next: Int, from still: CGRect? = nil) {
        guard clips.indices.contains(next), next != index else { return }
        from = isStill ? nil : still
        withAnimation(.spring(duration: 0.5, bounce: 0.1)) { index = next }
    }
}

// From where a still was into the middle.
private struct Flight: ViewModifier {
    let from: CGRect?
    func body(content: Content) -> some View {
        content.visualEffect { [from] view, place in
            let end = place.frame(in: .named("room"))
            return view
                .scaleEffect(from.map { $0.width / max(end.width, 1) } ?? 1, anchor: .topLeading)
                .offset(x: from.map { $0.minX - end.minX } ?? 0, y: from.map { $0.minY - end.minY } ?? 0)
        }
    }
}

// The others go by in columns, each at its own pace. Two on a phone.
private struct FloatingStills: View {
    let clips: [Clip]
    let colors: ArtColors
    let play: (Int, CGRect) -> Void
    let close: () -> Void
    @Environment(\.accessibilityReduceMotion) private var isStill
    @State private var began = Date.now
    private static let gap = 10.0
    private static let turns = [64.0, 78, 70, 82, 74, 68] // Seconds until each is back where it began

    // Where everything is at a moment. By the clock, so it's known where each still is when one is tapped.
    private struct Room {
        let size: CGSize
        let passed: Double
        var columns: Int { min(6, max(2, Int(size.width / 230))) }
        var width: Double { (size.width - gap * Double(columns + 1)) / Double(columns) }
        var height: Double { width * 9 / 16 }
        var rows: Int { max(1, Int((size.height / (height + gap)).rounded(.up)) + 1) }
        func x(_ column: Int) -> Double { gap + Double(column) * (width + gap) }
        func top(_ column: Int) -> Double {
            let all = Double(rows) * (height + gap)
            return -(passed / turns[column]).truncatingRemainder(dividingBy: 1) * all - (column.isMultiple(of: 2) ? 0 : height / 2)
        }
        func rect(_ column: Int, _ row: Int) -> CGRect { CGRect(x: x(column), y: top(column) + Double(row) * (height + gap), width: width, height: height) }
    }

    var body: some View {
        GeometryReader { place in
            if clips.count > 1 {
                TimelineView(.animation(minimumInterval: 1 / 30, paused: isStill)) { now in
                    let room = Room(size: place.size, passed: passed(now.date))
                    ZStack(alignment: .topLeading) {
                        ForEach(0..<room.columns, id: \.self) { column in
                            VStack(spacing: Self.gap) {
                                ForEach(0..<room.rows * 2, id: \.self) { row in
                                    still(clips[clip(column, row % room.rows)].id)
                                        .frame(width: room.width, height: room.height)
                                        .clipShape(.rect(cornerRadius: 14, style: .continuous))
                                }
                            }
                            .offset(x: room.x(column), y: room.top(column))
                        }
                    }
                    .frame(width: place.size.width, height: place.size.height, alignment: .topLeading)
                }
                .saturation(0.55).opacity(0.9)
                .overlay { LinearGradient(colors: [colors.first, colors.second], startPoint: .leading, endPoint: .trailing).blendMode(.multiply).opacity(0.6) }
            }
            Color.clear.contentShape(.rect).onTapGesture { point in tapped(point, in: Room(size: place.size, passed: passed(.now))) }
        }
        .clipped()
        .accessibilityHidden(true) // The buttons do all of this too
    }

    private func still(_ id: String) -> some View { Picture(url: YouTube.still(id), first: YouTube.small(id)) }

    private func tapped(_ point: CGPoint, in room: Room) {
        for column in 0..<(clips.count > 1 ? room.columns : 0) {
            for row in 0..<room.rows * 2 where room.rect(column, row).contains(point) {
                return play(clip(column, row % room.rows), room.rect(column, row))
            }
        }
        close()
    }

    private func clip(_ column: Int, _ row: Int) -> Int { (row + 1 + column * 3) % clips.count } // Each column starts further on
    private func passed(_ now: Date) -> Double { isStill ? 0 : now.timeIntervalSince(began) }
}
