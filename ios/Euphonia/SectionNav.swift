import SwiftUI

// The sections of the page that's open, and which one is being read. Pages name theirs with `.section("New")`.
@MainActor @Observable
final class PageSections: Identifiable {
    static let top = "Top"
    private(set) var names: [String] = []
    private(set) var current = top
    private(set) var target: Target? // Where the page should glide to
    var isOpen = false
    private var folds: [String: () -> Void] = [:] // Sections with a long list open, and what closes it
    struct Target: Equatable { var name: String; var turn: Int }

    @ObservationIgnored private var tops: [String: CGFloat] = [:] // On the screen
    @ObservationIgnored var height: CGFloat = 800 // The page's
    @ObservationIgnored private var isAtTop = true
    @ObservationIgnored private var isAtEnd = false
    @ObservationIgnored private(set) var isHeld = false // It shows what was picked, until the page is scrolled by hand

    var isShown: Bool { names.count > 1 } // Else there's nothing to jump between
    var items: [String] { [Self.top] + names }
    var place: Int { items.firstIndex(of: current) ?? 0 }

    func list(_ found: [String]) {
        guard found != names else { return }
        names = found
        if !isShown { isOpen = false }
        read()
    }
    func move(_ name: String, to top: CGFloat) {
        tops[name] = top
        read()
    }
    func scroll(isAtTop: Bool, isAtEnd: Bool) {
        (self.isAtTop, self.isAtEnd) = (isAtTop, isAtEnd)
        read()
    }
    func touch() { // A finger moves the page
        isHeld = false
        isOpen = false
        read()
    }
    func go(to name: String) {
        isHeld = true
        current = name
        target = Target(name: name, turn: (target?.turn ?? 0) + 1)
    }

    var canFold: Bool { folds[current] != nil }
    func setFold(_ name: String, _ close: (() -> Void)?) { folds[name] = close }
    // Back to where the section starts first, so the list closes below what's on the screen.
    func fold() {
        guard let close = folds[current] else { return }
        go(to: current)
        folds[current] = nil
        Task {
            try? await Task.sleep(for: .seconds(0.55))
            close()
        }
    }

    private func read() {
        if isHeld, items.contains(current) { return }
        let line = height * 0.35
        let next = isAtTop ? Self.top : (isAtEnd ? names : names.filter { tops[$0].map { $0 < line } ?? false }).last ?? Self.top
        if next != current { current = next }
    }
}

private struct SectionNames: PreferenceKey {
    static let defaultValue: [String] = []
    static func reduce(value: inout [String], nextValue: () -> [String]) { value += nextValue().filter { [value] in !value.contains($0) } }
}

private struct SectionMark: ViewModifier {
    let name: String
    @Environment(PageSections.self) private var sections: PageSections?
    @Environment(\.sectionGap) private var gap

    func body(content: Content) -> some View {
        content
            // Jumps stop at a mark just above it, clear of the clock and the back button.
            .background(alignment: .top) { Color.clear.frame(height: 1).id("section \(name)").alignmentGuide(.top) { $0[.top] + gap }.accessibilityHidden(true) }
            .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).minY } action: { sections?.move(name, to: $0) }
            .preference(key: SectionNames.self, value: [name])
    }
}

private struct LongList: ViewModifier {
    let name: String
    @Binding var isOpen: Bool
    @Environment(PageSections.self) private var sections: PageSections?

    func body(content: Content) -> some View {
        content.onChange(of: isOpen, initial: true) {
            sections?.setFold(name, isOpen ? { withAnimation(.easeOut(duration: 0.3)) { isOpen = false } } : nil)
        }
    }
}

extension EnvironmentValues {
    @Entry var sectionGap: CGFloat = 0
}

extension View {
    // Lists this part of the page in the section menu. A page's own start has the ID "top".
    func section(_ name: String) -> some View { modifier(SectionMark(name: name)) }
    // While a section's long list is open, a small bubble next to the section menu closes it from anywhere in the list.
    func longList(in name: String, isOpen: Binding<Bool>) -> some View { modifier(LongList(name: name, isOpen: isOpen)) }
    func hasSections(gap: CGFloat, isHidden: Bool) -> some View { modifier(SectionPage(gap: gap, isHidden: isHidden)) }
}

// Follows a page's scrolling, and glides it to the section that's picked.
private struct SectionPage: ViewModifier {
    let gap: CGFloat
    let isHidden: Bool
    @State private var sections = PageSections()
    @Environment(AppModel.self) private var app
    @Environment(\.accessibilityReduceMotion) private var isStill

    func body(content: Content) -> some View {
        ScrollViewReader { page in
            content
                .environment(sections)
                .environment(\.sectionGap, gap)
                .onPreferenceChange(SectionNames.self) { [sections] names in MainActor.assumeIsolated { sections.list(names) } }
                .onScrollGeometryChange(for: [Bool].self) { shape in
                    let y = shape.contentOffset.y + shape.contentInsets.top
                    return [y < 40, y > 40 && shape.visibleRect.maxY >= shape.contentSize.height + shape.contentInsets.bottom - 2]
                } action: { sections.scroll(isAtTop: $1[0], isAtEnd: $1[1]) }
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { sections.height = $0 }
                .onScrollPhaseChange { _, phase in if phase == .interacting { sections.touch() } }
                .simultaneousGesture(TapGesture().onEnded { sections.isOpen = false }, isEnabled: sections.isOpen)
                .task(id: sections.target) {
                    guard let target = sections.target else { return }
                    let id = target.name == PageSections.top ? "top" : "section \(target.name)"
                    withAnimation(isStill ? nil : .smooth(duration: 0.7)) { page.scrollTo(id, anchor: .top) }
                    // Sections above it can load on the way and push it down.
                    try? await Task.sleep(for: .seconds(1))
                    if !Task.isCancelled, sections.current == target.name, sections.target == target, target.name != PageSections.top, sections.isHeld {
                        withAnimation(isStill ? nil : .smooth(duration: 0.3)) { page.scrollTo(id, anchor: .top) }
                    }
                }
        }
        .onAppear { if !isHidden { app.open(sections) } }
        .onDisappear { app.close(sections) }
        .onChange(of: isHidden) { isHidden ? app.close(sections) : app.open(sections) }
    }
}

// A small glass title above the menu: the section being read. Tapping it opens it into a strip with the names of all the
// page's sections, end to end, and picking one glides there. Like the site's (SectionNav.jsx).
struct SectionNav: View {
    let sections: PageSections
    @State private var openedAt = Date.distantPast
    @State private var touches = 0
    @Namespace private var line

    var body: some View {
        HStack(spacing: 8) {
            menu
            if sections.canFold, !sections.isOpen { fold.transition(.scale(scale: 0.6).combined(with: .opacity)) }
        }
        .animation(.spring(duration: 0.4, bounce: 0.1), value: sections.canFold)
        .animation(.spring(duration: 0.45, bounce: 0.1), value: sections.isOpen)
    }

    private var fold: some View {
        Button { sections.fold() } label: {
            IconView(.up, size: 13).foregroundStyle(.onGlass).frame(width: 32, height: 32)
                .background { Circle().fill(.white.opacity(0.66)) }
                .glassEffect(.regular, in: .circle)
                .shadow(color: .black.opacity(0.1), radius: 10, y: 5)
                .padding(6).contentShape(.circle) // Easier to tap than it looks
        }
        .buttonStyle(Pressed())
        .padding(-6)
        .accessibilityLabel("Close the list in \(sections.current)")
    }

    private var menu: some View {
        ZStack {
            if sections.isOpen { strip.transition(.opacity) } else { title.transition(.opacity) }
        }
        .background { Capsule().fill(.white.opacity(0.66)) }
        .clipShape(.capsule)
        .glassEffect(.regular, in: .capsule)
        .shadow(color: .black.opacity(0.1), radius: 10, y: 5)
        .animation(.spring(duration: 0.45, bounce: 0.1), value: sections.isOpen)
        .animation(.spring(duration: 0.45, bounce: 0.1), value: sections.current)
        .sensoryFeedback(.selection, trigger: sections.isOpen) { _, isOpen in isOpen }
        .task(id: "\(sections.isOpen)\(touches)") { // Left alone, it folds
            guard sections.isOpen, !UIAccessibility.isVoiceOverRunning else { return }
            try? await Task.sleep(for: .seconds(4))
            if !Task.isCancelled { sections.isOpen = false }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("On this page")
    }

    private var title: some View {
        Button {
            openedAt = .now
            sections.isOpen = true
        } label: {
            HStack(spacing: 10) {
                Text(sections.current.uppercased()).font(.mono(14)).foregroundStyle(.onGlass).id(sections.current).transition(.opacity)
                Text("\(sections.place + 1)/\(sections.items.count)").font(.mono(13)).monospacedDigit().foregroundStyle(.onGlass.opacity(0.75))
            }
            .lineLimit(1).fixedSize().padding(.horizontal, 16).frame(height: 32).contentShape(.capsule)
        }
        .buttonStyle(Pressed())
        .accessibilityLabel("\(sections.current), \(sections.place + 1) of \(sections.items.count). Show all sections")
    }

    private var strip: some View {
        ViewThatFits(in: .horizontal) {
            names
            ScrollViewReader { list in
                ScrollView(.horizontal) { names }
                    .scrollIndicators(.hidden)
                    .onScrollPhaseChange { _, phase in if phase == .interacting { touches += 1 } }
                    // Names fade at the ends, so it shows when there are more.
                    .mask { LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.07), .init(color: .black, location: 0.93), .init(color: .clear, location: 1)], startPoint: .leading, endPoint: .trailing) }
                    .onAppear { list.scrollTo(sections.current, anchor: .center) }
                    .onChange(of: sections.current) { withAnimation(.smooth(duration: 0.45)) { list.scrollTo(sections.current, anchor: .center) } }
            }
        }
        .frame(height: 44)
    }

    private var names: some View {
        HStack(spacing: 0) {
            ForEach(sections.items, id: \.self) { name in
                let isCurrent = name == sections.current
                Button { pick(name) } label: {
                    Text(name.uppercased()).font(.mono(14)).lineLimit(1).fixedSize()
                        .foregroundStyle(.onGlass)
                        .padding(.vertical, 7)
                        .overlay(alignment: .bottom) { if isCurrent { Rainbow.line.frame(height: 2).matchedGeometryEffect(id: "line", in: line) } }
                        .padding(.horizontal, 11).frame(height: 44).contentShape(.rect)
                }
                .buttonStyle(Pressed())
                .accessibilityAddTraits(isCurrent ? .isSelected : [])
                .id(name)
            }
        }
        .padding(.horizontal, 12)
    }

    private func pick(_ name: String) {
        guard Date.now.timeIntervalSince(openedAt) > 0.35 else { return } // A double tap can't pick one by accident
        sections.go(to: name)
        Task {
            try? await Task.sleep(for: .seconds(0.6)) // It shows what was picked first
            sections.isOpen = false
        }
    }
}
