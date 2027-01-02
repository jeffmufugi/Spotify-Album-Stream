import SwiftUI

// Clear glass for what floats on a picture. A little dark in it keeps white readable on pale covers, and the rim catches the light.
struct OnPicture<Edge: InsettableShape>: ViewModifier {
    let shape: Edge
    var isTouched = false // It bends under the finger
    var isMoving = false // Glass can't keep up with a card that turns, so that one is frosted instead

    func body(content: Content) -> some View {
        Group {
            if isMoving {
                content.background { shape.fill(.ultraThinMaterial).environment(\.colorScheme, .dark) }
            } else {
                content.glassEffect(.clear.tint(.black.opacity(0.24)).interactive(isTouched), in: shape)
            }
        }
        .overlay { shape.strokeBorder(LinearGradient(colors: [.white.opacity(0.7), .white.opacity(0.1), .white.opacity(0.35)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 0.8).allowsHitTesting(false) }
    }
}

// Play or pause on a picture, in any size. A thin ring around it fills as the `song` plays.
struct GlassPlay: View {
    let isPlaying: Bool
    var size: CGFloat = 46
    var isBusy = false
    var isTouched = false
    var isMoving = false
    var hasRing = false

    var body: some View {
        ZStack { IconView(isPlaying ? .pause : .play, size: size * 0.3).offset(x: isPlaying ? 0 : size * 0.02).id(isPlaying).transition(.scale(scale: 0.6).combined(with: .opacity)) }
            .animation(.snappy(duration: 0.25), value: isPlaying)
            .foregroundStyle(.white).shadow(color: .black.opacity(0.25), radius: 3)
            .opacity(isBusy ? 0.4 : 1)
            .frame(width: size, height: size)
            .modifier(OnPicture(shape: Circle(), isTouched: isTouched, isMoving: isMoving))
            .overlay { if hasRing { PlayRing().padding(1) } }
            .shadow(color: .black.opacity(size > 40 ? 0.12 : 0), radius: 8, y: 3)
            .contentShape(.circle)
            .accessibilityHidden(true)
    }
}

// On its own, so only the ring changes as the song plays.
private struct PlayRing: View {
    @Environment(Player.self) private var player
    var body: some View { Circle().trim(from: 0, to: player.part).stroke(.white, style: StrokeStyle(lineWidth: 1.5, lineCap: .round)).rotationEffect(.degrees(-90)).allowsHitTesting(false) }
}

// The same for a whole list, on top of a cover. A tap before the songs are in counts once they are.
struct PlayAll: View {
    let songs: [Song]
    let name: String
    @State private var isWanted = false
    @Environment(Player.self) private var player

    private var isReady: Bool { songs.contains { $0.preview != nil } }

    var body: some View {
        let isOn = songs.contains(where: player.isOn), isPlaying = isOn && player.isPlaying
        Button {
            if isOn { isPlaying ? player.pause() : player.resume() } else if isReady { player.play(songs) } else { isWanted.toggle() }
        } label: { GlassPlay(isPlaying: isPlaying, isBusy: isWanted, isTouched: true, hasRing: isOn).padding(6).contentShape(.circle).padding(-6) }
            .buttonStyle(.plain)
            .padding(14)
            .sensoryFeedback(.impact, trigger: isPlaying)
            .onChange(of: isReady) { if isReady, isWanted { isWanted = false; player.play(songs) } }
            .task(id: isWanted) { // Not every song has a preview
                guard isWanted else { return }
                try? await Task.sleep(for: .seconds(12))
                if !Task.isCancelled { isWanted = false }
            }
            .accessibilityLabel("\(isPlaying ? "Pause" : "Play") \(name)")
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
