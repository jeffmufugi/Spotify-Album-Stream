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
