import AVFoundation
import SwiftUI

// Euphonia for iPhone: the live site in its own app, so it's always the latest version.
@main
struct EuphoniaApp: App {
    init() {
        // Previews play even when the phone is on silent, like in other music apps.
        try? AVAudioSession.sharedInstance().setCategory(.playback)
    }

    var body: some Scene {
        WindowGroup {
            SiteScreen().preferredColorScheme(.light) // The site only has a light look
        }
    }
}
