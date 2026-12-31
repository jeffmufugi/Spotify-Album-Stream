import SwiftUI

// The menu at the bottom, the page's sections above it, and the player on top. They float over the page, like on the site.
struct Dock: View {
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player

    var body: some View {
        let sections = app.sections.flatMap { $0.isShown ? $0 : nil }
        VStack(spacing: 8) {
            if player.song != nil { NowPlayer().transition(.move(edge: .bottom).combined(with: .opacity)) }
            if let sections { SectionNav(sections: sections).transition(.offset(y: 10).combined(with: .opacity)) }
            MenuBar()
        }
        .padding(.horizontal, 12)
        .frame(maxWidth: 560)
        .dynamicTypeSize(...DynamicTypeSize.large)
        .animation(.spring(duration: 0.45, bounce: 0.15), value: player.song == nil)
        .animation(.spring(duration: 0.45, bounce: 0.1), value: sections == nil)
    }
}

// Words on clear glass, with the rainbow line on its rim over the page that's open. It glides between them.
private struct MenuBar: View {
    @Environment(AppModel.self) private var app
    @State private var words: [AppTab: CGRect] = [:]

    var body: some View {
        HStack(spacing: 0) {
            ForEach(AppTab.allCases, id: \.self) { tab in
                Button { app.choose(tab) } label: {
                    Text(tab.title.uppercased())
                        .font(.mono(11.5))
                        .onGeometryChange(for: CGRect.self) { $0.frame(in: .named("menu")) } action: { words[tab] = $0 }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .contentShape(.rect)
                }
                .buttonStyle(Pressed())
                .foregroundStyle(.onGlass)
                .accessibilityAddTraits(app.tab == tab ? .isSelected : [])
            }
        }
        .padding(5)
        .frame(height: 56)
        .coordinateSpace(.named("menu"))
        .background { Capsule().fill(.white.opacity(0.62)) }
        .glassEffect(.regular, in: .capsule)
        .overlay {
            if let word = words[app.tab] {
                Rainbow.line
                    .frame(width: word.width, height: 28)
                    .position(x: word.midX, y: 14)
                    .mask { Capsule().strokeBorder(lineWidth: 2) }
                    .animation(.spring(duration: 0.55, bounce: 0.12), value: app.tab)
                    .allowsHitTesting(false)
            }
        }
        .shadow(color: .black.opacity(0.1), radius: 16, y: 8)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Menu")
    }
}

struct PlayPause: View {
    var size: CGFloat
    @Environment(Player.self) private var player

    var body: some View {
        Button { player.isPlaying ? player.pause() : player.resume() } label: {
            IconView(player.isPlaying ? .pause : .play, size: size)
                .frame(maxWidth: .infinity, maxHeight: .infinity).contentShape(.rect)
                .opacity(player.isLoading ? 0.35 : 1)
                .animation(.easeInOut(duration: 0.3), value: player.isLoading)
        }
        .accessibilityLabel(player.isPlaying ? "Pause" : "Play")
    }
}

struct Line: View {
    let part: Double
    let height: CGFloat

    var body: some View {
        GeometryReader { place in
            Color.ink.opacity(0.14)
            Color.ink.opacity(0.75).frame(width: place.size.width * min(max(part, 0), 1))
        }
        .frame(height: height)
    }
}
