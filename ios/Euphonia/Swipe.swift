import SwiftUI

// Follows a finger sideways from its first few points. Up and down still scrolls the page.
struct Swipe: UIGestureRecognizerRepresentable {
    var isOn = true
    var onStart: () -> Void = {}
    let onMove: (CGFloat) -> Void
    let onEnd: (_ x: CGFloat, _ speed: CGFloat) -> Void // Points, and points per second

    func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer {
        let pan = UIPanGestureRecognizer()
        pan.maximumNumberOfTouches = 1
        pan.delegate = context.coordinator
        return pan
    }

    func updateUIGestureRecognizer(_ pan: UIPanGestureRecognizer, context: Context) { if pan.isEnabled != isOn { pan.isEnabled = isOn } }

    func handleUIGestureRecognizerAction(_ pan: UIPanGestureRecognizer, context: Context) {
        let x = pan.translation(in: pan.view).x
        switch pan.state {
        case .began: onStart(); onMove(x)
        case .changed: onMove(x)
        case .ended: onEnd(x, pan.velocity(in: pan.view).x)
        case .cancelled, .failed: onEnd(0, 0)
        default: break
        }
    }

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Sideways { Sideways() }

    final class Sideways: NSObject, UIGestureRecognizerDelegate {
        func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
            guard let pan = recognizer as? UIPanGestureRecognizer else { return true }
            let speed = pan.velocity(in: pan.view)
            return abs(speed.x) > abs(speed.y)
        }
        // The page waits until it's clear which way the finger goes.
        func gestureRecognizer(_ recognizer: UIGestureRecognizer, shouldBeRequiredToFailBy other: UIGestureRecognizer) -> Bool {
            other is UIPanGestureRecognizer && other.view is UIScrollView
        }
    }
}

// A finger flicks through a few things, with a clean cut from one to the next. The last leads back to the first.
struct Flick: ViewModifier {
    let ids: [String]
    let current: String?
    var isOn = true
    var isFelt = true // A tick for each one
    @Binding var isSwiping: Bool // Lifting the finger isn't a tap
    let pick: (String) -> Void
    @State private var startedOn = 0
    private static let step: CGFloat = 56 // How far from one to the next

    func body(content: Content) -> some View {
        content.contentShape(.rect)
            .gesture(Swipe(isOn: isOn && ids.count > 1) {
                startedOn = ids.firstIndex { $0 == current } ?? 0
                isSwiping = true
            } onMove: { x in
                let steps = Int((abs(x) + Self.step / 2) / Self.step) * (x < 0 ? 1 : -1) // The first one comes sooner
                guard !ids.isEmpty else { return }
                let next = ids[(((startedOn + steps) % ids.count) + ids.count) % ids.count]
                if next != current { pick(next) }
            } onEnd: { _, _ in
                Task { isSwiping = false }
            })
            .sensoryFeedback(.selection, trigger: current) { _, _ in isFelt }
    }
}
