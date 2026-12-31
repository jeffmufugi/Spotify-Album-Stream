import AVFoundation
import SwiftUI

// Euphonia for iPhone. Its tabs, albums, artists and the player are the app's own, drawn like the site (see Design.swift).
// Smaller pages, such as the daily game, still show the site's (see WebPage.swift).
@main
struct EuphoniaApp: App {
    @State private var app = AppModel()

    init() {
        UIWindow.appearance().backgroundColor = UIColor(.paper) // Shows at the keyboard's round corners
        // Previews play even when the phone is on silent, like in other music apps.
        try? AVAudioSession.sharedInstance().setCategory(.playback)
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(app)
                .environment(app.player)
                .preferredColorScheme(.light) // The site's pages only have a light look
                .tint(.ink)
        }
    }
}
