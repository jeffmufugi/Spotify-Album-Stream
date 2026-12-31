import SwiftUI

// The site up to the bottom edge, and what shows until it's there or when it can't be reached.
struct SiteScreen: View {
    @State private var site = Site()

    var body: some View {
        ZStack {
            Color.paper.ignoresSafeArea()
            SiteView(site: site)
                .ignoresSafeArea(edges: [.bottom, .horizontal])
                .opacity(site.state == .ready ? 1 : 0)
            switch site.state {
            case .loading:
                (Text("EUPHONI").tracking(-2.6) + Text("A")) // Tracking on the last letter would cut it off
                    .font(.system(size: 38, weight: .semibold))
                    .foregroundStyle(.ink)
            case .failed:
                VStack(spacing: 14) {
                    Text("Can't reach Euphonia").font(.title3.weight(.semibold))
                    Text("Check your connection, then try again.").font(.subheadline)
                    Button("Try again") { site.load() }
                        .buttonStyle(.bordered)
                        .buttonBorderShape(.capsule)
                }
                .tint(.ink)
                .foregroundStyle(.ink)
            case .ready:
                EmptyView()
            }
        }
        .animation(.easeOut(duration: 0.35), value: site.state)
    }
}

extension ShapeStyle where Self == Color {
    static var paper: Color { Color(red: 242 / 255, green: 242 / 255, blue: 242 / 255) } // Also in the assets, for the launch screen
    static var ink: Color { Color(red: 0.27, green: 0.27, blue: 0.27) }
}
