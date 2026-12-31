import SwiftUI
import UIKit

extension URL {
    enum CoverSize: String { case small = "1e02", large = "b273", hero = "82c1" } // 300, 640 and 2000 pixels

    // Spotify and Apple have each album cover in several sizes. Other pictures stay as they are.
    func cover(_ size: CoverSize) -> URL {
        let apple = ["1e02": "300x300bb", "b273": "640x640bb", "82c1": "1500x1500bb"][size.rawValue]!
        return URL(string: absoluteString.replacing(#/ab67616d0000[0-9a-f]{4}/#, with: "ab67616d0000\(size.rawValue)").replacing(#/\d+x\d+bb/#, with: apple)) ?? self
    }
}

// Pictures stay in memory, so lists don't flicker when they scroll back.
enum Pictures {
    nonisolated(unsafe) private static let kept: NSCache<NSURL, UIImage> = {
        let cache = NSCache<NSURL, UIImage>()
        cache.totalCostLimit = 150 * 1024 * 1024
        return cache
    }()

    static func ready(_ url: URL?) -> UIImage? { url.flatMap { kept.object(forKey: $0 as NSURL) } }

    static func load(_ url: URL?) async -> UIImage? {
        guard let url else { return nil }
        if let picture = ready(url) { return picture }
        guard let (data, response) = try? await URLSession.shared.data(from: url), (response as? HTTPURLResponse)?.statusCode == 200,
              let picture = await UIImage(data: data)?.byPreparingForDisplay() else {
            // Not every YouTube video has the sharp one.
            return url.lastPathComponent == "hq720.jpg" ? await load(url.deletingLastPathComponent().appending(path: "hqdefault.jpg")) : nil
        }
        kept.setObject(picture, forKey: url as NSURL, cost: Int(picture.size.width * picture.size.height * 4))
        return picture
    }
}

// A picture that fades in. It fills whatever space it gets.
struct Picture: View {
    let url: URL?
    var first: URL? // A smaller one that may be there already, until this one is
    @State private var shown: UIImage?

    var body: some View {
        Color(white: 0.867)
            .overlay {
                if let picture = shown ?? Pictures.ready(url) ?? Pictures.ready(first) {
                    Image(uiImage: picture).resizable().scaledToFill().transition(.opacity)
                }
            }
            .clipped()
            .task(id: url) {
                if let ready = Pictures.ready(url) { shown = ready; return }
                let found = await Pictures.load(url)
                guard !Task.isCancelled else { return }
                withAnimation(.easeOut(duration: 0.25)) { shown = found }
            }
            .accessibilityHidden(true)
    }
}

// A cover's two strongest colors, softened to sit behind dark text. The same way the site picks them (useArtColors.js).
struct ArtColors: Equatable {
    var first: Color
    var second: Color
    static let plain = ArtColors(first: Color(white: 0.8), second: Color(white: 0.86))

    static func read(_ url: URL?) async -> ArtColors? {
        guard let picture = await Pictures.load(url?.cover(.small)) else { return nil }
        return await read(picture)
    }

    static func read(_ picture: UIImage) async -> ArtColors {
        await Task.detached(priority: .userInitiated) { pick(picture) }.value
    }

    private struct Group { var weight = 0.0, x = 0.0, y = 0.0, saturation = 0.0 }

    private static func pick(_ picture: UIImage) -> ArtColors {
        let side = 32
        var pixels = [UInt8](repeating: 0, count: side * side * 4)
        guard let image = picture.cgImage,
              let context = CGContext(data: &pixels, width: side, height: side, bitsPerComponent: 8, bytesPerRow: side * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
        else { return .plain }
        context.interpolationQuality = .medium
        context.draw(image, in: CGRect(x: 0, y: 0, width: side, height: side))

        var groups = [Group](repeating: Group(), count: 12)
        for i in stride(from: 0, to: pixels.count, by: 4) {
            let (hue, saturation, light) = hsl(Double(pixels[i]) / 255, Double(pixels[i + 1]) / 255, Double(pixels[i + 2]) / 255)
            let weight = saturation * (1 - abs(2 * light - 1)) // Near-black and near-white pixels barely count
            if weight < 0.08 { continue }
            let place = Int(hue / 30) % 12
            groups[place].weight += weight
            groups[place].x += cos(hue * .pi / 180) * weight
            groups[place].y += sin(hue * .pi / 180) * weight
            groups[place].saturation += saturation * weight
        }
        let ranked = groups.sorted { $0.weight > $1.weight }
        guard ranked[0].weight >= Double(side * side) * 0.01 else { return .plain }
        return ArtColors(first: soften(ranked[0]), second: soften(ranked[1].weight > ranked[0].weight * 0.12 ? ranked[1] : ranked[0]))
    }

    private static func soften(_ group: Group) -> Color {
        let hue = (atan2(group.y, group.x) * 180 / .pi + 360).truncatingRemainder(dividingBy: 360) / 360
        let saturation = min(max(group.saturation / group.weight, 0.55), 0.8), light = 0.78
        // SwiftUI counts brightness, not lightness
        let brightness = light + saturation * min(light, 1 - light)
        return Color(hue: hue, saturation: 2 * (1 - light / brightness), brightness: brightness)
    }

    private static func hsl(_ r: Double, _ g: Double, _ b: Double) -> (Double, Double, Double) {
        let high = max(r, g, b), low = min(r, g, b), range = high - low, light = (high + low) / 2
        guard range > 0 else { return (0, 0, light) }
        let hue = high == r ? ((g - b) / range + 6).truncatingRemainder(dividingBy: 6) : high == g ? (b - r) / range + 2 : (r - g) / range + 4
        return (hue * 60, range / (1 - abs(2 * light - 1)), light)
    }
}
