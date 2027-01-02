import SwiftUI

// The site's look (index.css, AlbumPage.css and Home.css): sharp pictures, thin lines, big tight capitals, and Roboto
// Mono for everything else. Only what floats is round.

extension ShapeStyle where Self == Color {
    static var paper: Color { Color(red: 242 / 255, green: 242 / 255, blue: 242 / 255) } // Also in the assets, for the launch screen
    static var ink: Color { Color(red: 70 / 255, green: 70 / 255, blue: 70 / 255) }
    static var onGlass: Color { Color(red: 14 / 255, green: 14 / 255, blue: 14 / 255) } // Darker, as anything can be behind it
    static var soft: Color { Color(red: 107 / 255, green: 107 / 255, blue: 107 / 255) }
    static var rule: Color { Color(red: 214 / 255, green: 214 / 255, blue: 214 / 255) }
    static var streams: Color { Color(red: 80 / 255, green: 118 / 255, blue: 0) }
}

enum Rainbow {
    static let colors = [0xd68533, 0xc53b2e, 0xbb358a, 0x6e40c2, 0x2177b8, 0x21a918].map { hex in
        Color(red: Double(hex >> 16) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255)
    }
    static let line = LinearGradient(colors: colors, startPoint: .leading, endPoint: .trailing)
}

extension Font {
    static func mono(_ size: CGFloat, light: Bool = false) -> Font { .custom(light ? "RobotoMono-Light" : "RobotoMono-Regular", size: size, relativeTo: .body) }
    static func inter(_ size: CGFloat, heavy: Bool = false) -> Font { .custom(heavy ? "InterTight-ExtraBold" : "InterTight-SemiBold", size: size, relativeTo: .title) }
}

extension Text {
    // Inter Tight is Inter set closer, so it needs less of the site's -0.06em.
    func headline(_ size: CGFloat) -> some View { font(.inter(size)).tracking(-0.036 * size).lineHeight(.multiple(factor: 0.98)) }
    func figure(_ size: CGFloat) -> some View { font(.inter(size, heavy: true).monospacedDigit()).tracking(-0.04 * size) }
}

// Slowly moving rainbow words, for artists and the top line of a page.
struct RainbowText: View {
    let text: String
    @Environment(\.accessibilityReduceMotion) private var isStill

    init(_ text: String) { self.text = text }

    var body: some View {
        Text(text.uppercased())
            .foregroundStyle(.clear)
            .overlay {
                // By the clock, as an endless animation would keep a closing screen from going away.
                TimelineView(.animation(minimumInterval: 1 / 20, paused: isStill)) { now in
                    let place = isStill ? 0 : (1 - cos(now.date.timeIntervalSinceReferenceDate * .pi / 10)) / 2
                    GeometryReader { box in Rainbow.line.frame(width: box.size.width * 4).offset(x: -box.size.width * 3 * place) }
                }
                .mask { Text(text.uppercased()) }
                .allowsHitTesting(false)
            }
            .accessibilityLabel(text)
    }
}

struct Rule: View {
    var body: some View { Color.rule.frame(height: 1).accessibilityHidden(true) }
}

// A part of a page, under a line.
struct Part<Content: View>: View {
    var title: String?
    var big: String?
    var note: String?
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Rule().padding(.horizontal, 16)
            VStack(alignment: .leading, spacing: 5) {
                if let title { Text("\(title):".uppercased()).font(.mono(16)) }
                if let big { Text(big.uppercased()).headline(32) }
                if let note { Text(note).font(.mono(14, light: true)).foregroundStyle(.soft) }
            }
            .accessibilityElement(children: .combine)
            .accessibilityAddTraits(.isHeader)
            .padding(.horizontal, 16)
            .padding(.top, 22)
            .padding(.bottom, title == nil && big == nil ? 0 : 14)
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: Icons

// The site's own icons, drawn from the same lines.
enum Icon: String {
    case play = "16|M4.5 2.5 L4.5 13.5 L13.5 8 Z"
    case pause = "16|M4 3 L7 3 L7 13 L4 13 Z M9 3 L12 3 L12 13 L9 13 Z"
    case back = "16|M12.5 3.5 L12.5 12.5 L6 8 Z M4 3.5 L4 12.5"
    case next = "16|M3.5 3.5 L3.5 12.5 L10 8 Z M12 3.5 L12 12.5"
    case shuffle = "16|M1.5 4.5 L3.9 4.5 C4.9 4.5 5.8 5 6.3 5.8 L9.3 10.2 C9.8 11 10.7 11.5 11.7 11.5 L14.2 11.5 M1.5 11.5 L3.9 11.5 C4.9 11.5 5.8 11 6.3 10.2 M9.3 5.8 C9.8 5 10.7 4.5 11.7 4.5 L14.2 4.5 M12.4 2.5 L14.4 4.5 L12.4 6.5 M12.4 9.5 L14.4 11.5 L12.4 13.5"
    case again = "16|M2.5 7 L2.5 6 C2.5 4.6 3.6 3.5 5 3.5 L13 3.5 M11 1.5 L13 3.5 L11 5.5 M13.5 9 L13.5 10 C13.5 11.4 12.4 12.5 11 12.5 L3 12.5 M5 14.5 L3 12.5 L5 10.5"
    case close = "16|M4 4 L12 12 M12 4 L4 12"
    case up = "16|M3.5 10 L8 5.5 L12.5 10"
    case down = "16|M3.5 6 L8 10.5 L12.5 6"
    case arrow = "12|M1.5 10.5 L10.5 1.5 M3.5 1.5 L10.5 1.5 L10.5 8.5"
    case add = "16|M8 3 L8 13 M3 8 L13 8"
    case check = "16|M3 8.5 L6.2 11.7 L13 5"
    case list = "16|M2.5 4 L13.5 4 M2.5 8 L13.5 8 M2.5 12 L9 12"
    case bookmark = "16|M3.5 2 L12.5 2 L12.5 14 L8 10.4 L3.5 14 Z"
    case share = "16|M8 10 L8 2 M5 4.8 L8 1.8 L11 4.8 M4.5 7 L3 7 L3 14 L13 14 L13 7 L11.5 7"
    case left = "16|M10 3.5 L5.5 8 L10 12.5"
    case right = "16|M6 3.5 L10.5 8 L6 12.5"
    case refresh = "16|M13.3 8 C13.3 10.9 10.9 13.3 8 13.3 C5.1 13.3 2.7 10.9 2.7 8 C2.7 5.1 5.1 2.7 8 2.7 C9.4 2.7 10.7 3.2 11.6 4.1 L13.3 5 M13.3 2 L13.3 5 L10.3 5"
    case edit = "16|M3 13 L3.6 10.4 L11 3 L13 5 L5.6 12.4 Z"

    fileprivate var isFilled: Bool { [.play, .pause, .back, .next].contains(self) }
}

private struct IconShape: Shape {
    let icon: Icon

    func path(in box: CGRect) -> Path {
        let parts = icon.rawValue.split(separator: "|")
        let scale = min(box.width, box.height) / (Double(parts[0]) ?? 16)
        var path = Path()
        var letter: Character = "M"
        var numbers: [Double] = []
        func point(_ at: Int) -> CGPoint { CGPoint(x: box.minX + numbers[at] * scale, y: box.minY + numbers[at + 1] * scale) }
        for piece in parts[1].split(separator: " ") {
            if piece == "Z" { path.closeSubpath(); continue }
            var number = piece
            if let first = piece.first, first.isLetter { letter = first; number = piece.dropFirst(); numbers = [] }
            numbers.append(Double(number) ?? 0)
            if letter == "C" ? numbers.count < 6 : numbers.count < 2 { continue }
            switch letter {
            case "M": path.move(to: point(0))
            case "C": path.addCurve(to: point(4), control1: point(0), control2: point(2))
            default: path.addLine(to: point(0))
            }
            numbers = []
        }
        return path
    }
}

struct IconView: View {
    let icon: Icon
    var size: CGFloat = 14
    var weight: CGFloat = 1.3
    var isFilled = false

    init(_ icon: Icon, size: CGFloat = 14, weight: CGFloat = 1.3, isFilled: Bool = false) {
        (self.icon, self.size, self.weight, self.isFilled) = (icon, size, weight, isFilled)
    }

    var body: some View {
        ZStack {
            if icon.isFilled || isFilled { IconShape(icon: icon).fill() }
            if icon != .play && icon != .pause { IconShape(icon: icon).stroke(style: StrokeStyle(lineWidth: weight * size / 15, lineCap: .round, lineJoin: .round)) }
        }
        .frame(width: size, height: size)
        .compositingGroup() // So its line and its fill fade as one
        .accessibilityHidden(true)
    }
}

// MARK: Buttons

// The outlined ovals under every title. The main one is filled.
struct Pill: ButtonStyle {
    var isOn = false
    var isQuiet = false // With a softer outline, for filters

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.mono(16)).lineLimit(1).minimumScaleFactor(0.85) // Shrinks a little before it would be cut off
            .padding(.horizontal, isQuiet ? 16 : 20)
            .frame(minHeight: isQuiet ? 38 : 42)
            .foregroundStyle(isOn ? .paper : .ink)
            .background(isOn ? Color.ink : .clear, in: .capsule)
            .overlay { Capsule().strokeBorder(isOn || !isQuiet ? Color.ink : .rule, lineWidth: 1) }
            .contentShape(.capsule)
            .opacity(configuration.isPressed ? 0.55 : 1)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

// Words with an icon after or before them.
struct PillLabel: View {
    let text: String
    var icon: Icon?
    var isFirst = false
    var isFilled = false

    init(_ text: String, _ icon: Icon? = nil, isFirst: Bool = false, isFilled: Bool = false) {
        (self.text, self.icon, self.isFirst, self.isFilled) = (text, icon, isFirst, isFilled)
    }

    var body: some View {
        HStack(spacing: 10) {
            if isFirst, let icon { IconView(icon, size: 13, isFilled: isFilled) }
            Text(text.lowercased())
            if !isFirst, let icon { IconView(icon, size: 11, weight: 1.2) }
        }
    }
}

struct Pressed: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.opacity(configuration.isPressed ? 0.5 : 1).animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

// Lays buttons out in lines, as many as fit.
struct Flow: Layout {
    var gap: CGFloat = 10

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let rows = rows(subviews, width: proposal.width ?? .infinity)
        return CGSize(width: proposal.width ?? rows.map(\.width).max() ?? 0, height: rows.reduce(0) { $0 + $1.height } + gap * CGFloat(max(0, rows.count - 1)))
    }

    func placeSubviews(in box: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = box.minY
        for row in rows(subviews, width: box.width) {
            var x = box.minX
            for index in row.items {
                let size = size(subviews[index], box.width)
                subviews[index].place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(size))
                x += size.width + gap
            }
            y += row.height + gap
        }
    }

    private struct Row { var items: [Int] = []; var width: CGFloat = 0; var height: CGFloat = 0 }
    private func size(_ view: LayoutSubview, _ width: CGFloat) -> CGSize {
        let size = view.sizeThatFits(.unspecified)
        return size.width > width ? view.sizeThatFits(ProposedViewSize(width: width, height: nil)) : size
    }
    private func rows(_ views: Subviews, width: CGFloat) -> [Row] {
        var rows = [Row()]
        for index in views.indices {
            let size = size(views[index], width)
            if !rows[rows.count - 1].items.isEmpty, rows[rows.count - 1].width + gap + size.width > width { rows.append(Row()) }
            let gap = rows[rows.count - 1].items.isEmpty ? 0 : gap
            rows[rows.count - 1].items.append(index)
            rows[rows.count - 1].width += gap + size.width
            rows[rows.count - 1].height = max(rows[rows.count - 1].height, size.height)
        }
        return rows
    }
}

// MARK: Pages

extension View {
    // Room at the end of a page for the menu, and the player when it's there.
    // `cover`: how far a picture at the top reaches behind the clock. `isPlain`: without the section menu.
    func page(cover: CGFloat = 0, isPlain: Bool = false) -> some View { modifier(Page(cover: cover, isPlain: isPlain)) }
}

private struct Page: ViewModifier {
    let cover: CGFloat
    let isPlain: Bool
    @State private var isUnderClock = false
    @Environment(\.isPresented) private var hasBack
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player

    func body(content: Content) -> some View {
        content
            .onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top > max(cover - 70, 6) } action: { isUnderClock = $1 }
            .overlay(alignment: .top) {
                LinearGradient(stops: [.init(color: .paper, location: 0), .init(color: .paper.opacity(0.94), location: 0.6), .init(color: .paper.opacity(0), location: 1)], startPoint: .top, endPoint: .bottom)
                    .frame(height: 84).ignoresSafeArea(edges: .top).opacity(isUnderClock ? 1 : 0) // Keeps words from running through the clock. Never on a cover.
                    .frame(height: 0, alignment: .top)
                    .animation(.easeOut(duration: 0.2), value: isUnderClock).allowsHitTesting(false).accessibilityHidden(true)
            }
            .contentMargins(.bottom, (player.song == nil ? 96 : 156) + (app.sections?.isShown == true ? 40 : 0), for: .scrollContent)
            .hasSections(gap: cover == 0 ? 6 : hasBack ? 104 : 62, isHidden: isPlain)
            .scrollIndicators(.hidden)
            .scrollEdgeEffectHidden(true, for: .all)
            .background(Color.paper)
            .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
            .font(.mono(16))
            .foregroundStyle(.ink)
    }
}

// The end of a page, as on the site: the copyright line, then the site's name.
struct PageEnd: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        VStack(spacing: 0) {
            Text("© 2025–2026 Jeff Mufugi. All rights reserved.")
            HStack(spacing: 10) {
                link("Terms", "/terms")
                Text("·").accessibilityHidden(true)
                link("Privacy", "/privacy")
            }
            Text("EUPHONIA").headline(64).lineLimit(1).minimumScaleFactor(0.5).foregroundStyle(.ink).accessibilityLabel("Euphonia").padding(.top, 6)
            Text("See what the world is really streaming.").padding(.top, 8)
        }
        .font(.mono(14, light: true)).foregroundStyle(.soft).multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 16).padding(.top, 28).padding(.bottom, 20)
    }

    private func link(_ name: String, _ path: String) -> some View {
        Button { app.show(.web(path)) } label: { Text(name).underline().frame(minHeight: 44).contentShape(.rect) }.buttonStyle(Pressed())
    }
}

struct Waiting: View {
    var text = "Loading…"
    var body: some View { Text(text).font(.mono(16, light: true)).foregroundStyle(.soft).padding(16) }
}

struct Problem: View {
    let text: String
    let retry: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(text.uppercased()).headline(32)
            Text("Check your connection, then try again.").font(.mono(16))
            Button("try again", action: retry).buttonStyle(Pill())
        }
        .foregroundStyle(.ink)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
    }
}

// A soft fade of a cover's colors behind the words, as at the top of the site's pages.
struct Glow: View {
    let colors: ArtColors?

    var body: some View {
        ZStack {
            if let colors {
                RadialGradient(colors: [colors.first, colors.first.opacity(0)], center: .topLeading, startRadius: 0, endRadius: 380)
                RadialGradient(colors: [colors.second, colors.second.opacity(0)], center: .topTrailing, startRadius: 0, endRadius: 300)
            }
        }
        .opacity(0.6)
        .frame(height: 420)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
