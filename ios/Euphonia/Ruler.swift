import SwiftUI

// Numbers as the lines of a ruler, which slides under a mark in the middle with a tick for each. Each has a line,
// with a longer one and the number for every decade. When it `loops`, for a few places, the last leads on to the first again, so it can
// be spun either way from anywhere. Then only the first has a longer line, and the only words are the ones under the mark, which say where it is.
struct Ruler: View {
    let values: [Int]
    let value: Int
    let name: String
    var loops = false
    var label: (Int) -> String = { "#\($0)" } // Under the mark, when it loops
    var isSmall = false // For the glass menu
    let pick: (Int) -> Void
    @State private var spot: Int? // The line under the mark, counted from the left
    @State private var picked: Int? // What it last told the page, which comes back as `value`
    @State private var isTouched = false // Else it's only finding its place
    @State private var width: CGFloat = 400

    private var step: CGFloat { isSmall ? 28 : loops ? 20 : 16 }
    private var height: CGFloat { isSmall ? 44 : 60 }
    private var tint: Color { isSmall ? .onGlass : .ink }
    private var rounds: Int { loops ? 610 / max(1, values.count) | 1 : 1 } // More than one spin gets through. It starts in the middle one, and goes back there at rest.
    private var middle: Int { rounds / 2 * values.count }

    private func number(_ spot: Int) -> Int { values[spot % values.count] }
    // The closest line with that number
    private func find(_ value: Int) -> Int? {
        guard let first = values.firstIndex(of: value) else { return nil }
        guard loops, let spot else { return middle + first }
        let ahead = (first - spot % values.count + values.count) % values.count
        return spot + (ahead > values.count / 2 ? ahead - values.count : ahead)
    }

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(spacing: 0) {
                ForEach(0..<values.count * rounds, id: \.self) { line in
                    let one = number(line), isLong = loops ? one == values.first : one % 10 == 0
                    tint.opacity(isLong ? 0.9 : 0.35).frame(width: isLong ? 2 : 1, height: (isLong ? 30 : 18) * (isSmall ? 0.55 : 1))
                        .frame(width: step, height: height, alignment: .top)
                        .overlay(alignment: .bottom) { if isLong, !loops { Text(String(one)).font(.mono(13)).foregroundStyle(.soft).fixedSize() } }
                }
            }
            .scrollTargetLayout()
        }
        .scrollIndicators(.hidden)
        .contentMargins(.horizontal, (width - step) / 2, for: .scrollContent)
        .contentMargins(.bottom, 0, for: .scrollContent)
        .scrollTargetBehavior(.viewAligned)
        .scrollPosition(id: $spot, anchor: .center)
        .onScrollPhaseChange { _, phase in
            if phase == .interacting { isTouched = true }
            if phase == .idle, loops, let spot, abs(spot - middle) > values.count * 4 {
                // Looks the same there, with room to spin on both sides
                isTouched = false
                var still = Transaction()
                still.disablesAnimations = true
                withTransaction(still) { self.spot = middle + spot % values.count }
            }
        }
        .frame(height: height)
        .mask { LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.2), .init(color: .black, location: 0.8), .init(color: .clear, location: 1)], startPoint: .leading, endPoint: .trailing) }
        .overlay(alignment: .bottom) { if loops { Text(label(value)).font(.mono(14)).lineLimit(1).fixedSize().contentTransition(.numericText(value: Double(value))).animation(.snappy(duration: 0.2), value: value).allowsHitTesting(false) } }
        .overlay(alignment: .top) { tint.frame(width: isSmall ? 4 : 5, height: isSmall ? 22 : 40).clipShape(.capsule).allowsHitTesting(false) }
        .contentShape(.rect)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        .onAppear { if spot == nil { spot = find(value) } }
        .onChange(of: value) { // Changed from somewhere else
            guard value != picked, let next = find(value), next != spot else { return }
            isTouched = false
            picked = nil
            withAnimation(.snappy(duration: 0.25)) { spot = next }
        }
        .onChange(of: spot) {
            guard isTouched, let spot, number(spot) != value else { return }
            picked = number(spot)
            pick(number(spot))
        }
        .accessibilityElement()
        .accessibilityLabel(name).accessibilityValue(loops ? label(value) : String(value))
        .accessibilityAdjustableAction { way in
            let next = value + (way == .increment ? 1 : -1)
            if values.contains(next) { pick(next) }
        }
    }
}
