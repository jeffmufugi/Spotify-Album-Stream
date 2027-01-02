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

// A small glass title above the menu: the section being read, with a line for each. A tap or a drag opens it into the app's slider with
// the sections' names, and the page glides to the one it stops on.
struct SectionNav: View {
    let sections: PageSections
    @State private var next: String? // Under the mark, while it slides
    @State private var startedOn: Int? // Dragged while it was small

    private static let step: CGFloat = 28 // The slider's

    var body: some View {
        HStack(spacing: 8) {
            menu
            if sections.canFold, !sections.isOpen { fold.transition(.scale(scale: 0.6).combined(with: .opacity)) }
        }
        .animation(.spring(duration: 0.4, bounce: 0.1), value: sections.canFold)
        .animation(.spring(duration: 0.4, bounce: 0.1), value: sections.isOpen)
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
            if sections.isOpen { slider.transition(.opacity) } else { title.transition(.opacity) }
        }
        .background { Capsule().fill(.white.opacity(0.66)) }
        .clipShape(.capsule)
        .glassEffect(.regular, in: .capsule)
        .shadow(color: .black.opacity(0.1), radius: 10, y: 5)
        // The drag that opens it goes on in the slider. After that, the slider has its own.
        .gesture(Swipe(isOn: !sections.isOpen || startedOn != nil) {
            startedOn = sections.place
            sections.isOpen = true
        } onMove: { x in
            let count = sections.items.count
            guard let startedOn, count > 0 else { return }
            let place = (startedOn - Int((x / Self.step).rounded())) % count
            show(sections.items[(place + count) % count])
        } onEnd: { _, _ in startedOn = nil })
        .animation(.spring(duration: 0.4, bounce: 0.1), value: sections.isOpen)
        .animation(.spring(duration: 0.4, bounce: 0.1), value: sections.current)
        .sensoryFeedback(.selection, trigger: sections.isOpen) { _, isOpen in isOpen }
        .sensoryFeedback(.selection, trigger: next) { _, next in next != nil }
        .task(id: next) { // Once it stops on one
            guard let next, (try? await Task.sleep(for: .seconds(0.3))) != nil else { return }
            if next != sections.current { sections.go(to: next) }
            self.next = nil
        }
        .task(id: "\(sections.isOpen)\(next ?? "")\(startedOn != nil)") { // Left alone, it gets small again
            guard sections.isOpen, next == nil, startedOn == nil, !UIAccessibility.isVoiceOverRunning else { return }
            guard (try? await Task.sleep(for: .seconds(2.5))) != nil else { return }
            sections.isOpen = false
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("On this page")
    }

    private func show(_ name: String) { if name != next ?? sections.current { next = name } }

    private var title: some View {
        Button { sections.isOpen = true } label: {
            HStack(spacing: 11) {
                Text(sections.current.uppercased()).font(.mono(14)).id(sections.current).transition(.opacity)
                HStack(alignment: .top, spacing: 4) {
                    ForEach(sections.items, id: \.self) { name in
                        let isCurrent = name == sections.current
                        Capsule().opacity(isCurrent ? 1 : 0.4).frame(width: isCurrent ? 2.5 : 1, height: isCurrent ? 13 : 8)
                    }
                }
                .frame(height: 13, alignment: .top)
            }
            .foregroundStyle(.onGlass)
            .lineLimit(1).fixedSize().padding(.horizontal, 16).frame(height: 32).contentShape(.capsule)
        }
        .buttonStyle(Pressed())
        .accessibilityLabel("\(sections.current), \(sections.place + 1) of \(sections.items.count). Show the sections")
    }

    private var slider: some View {
        let items = sections.items, shown = next ?? sections.current
        return Ruler(values: Array(1...max(1, items.count)), value: (items.firstIndex(of: shown) ?? 0) + 1, name: "Section", loops: true,
                     label: { items.indices.contains($0 - 1) ? items[$0 - 1].uppercased() : "" }, isSmall: true) { if items.indices.contains($0 - 1) { show(items[$0 - 1]) } }
            .id(items.count)
            .frame(width: 236).padding(.top, 7).padding(.bottom, 6)
    }
}
