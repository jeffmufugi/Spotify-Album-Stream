import AVFoundation
import MediaPlayer
import SwiftUI

// The app's one music player. It plays 30-second previews one after another, also with the phone locked. Songs started
// in one of the web screens play here too, and that screen then decides what comes next (see WebPage.swift).
@MainActor @Observable
final class Player {
    enum Repeat: String { case off, all, one }
    private(set) var queue: [Song] = []
    private(set) var isShuffled = false
    private(set) var repeats = Repeat.off
    @ObservationIgnored private var order: [Song] = [] // The queue before it was shuffled
    private(set) var song: Song?
    private(set) var isPlaying = false
    private(set) var isLoading = false
    private(set) var time = 0.0
    private(set) var length = 30.0
    private(set) var colors = ArtColors.plain
    var isOpen = false // The big player
    private(set) var looking: String? // The song whose preview is being looked up
    private(set) var missing = 0 // Goes up when there's none

    @ObservationIgnored var played: (Song) -> Void = { _ in }
    @ObservationIgnored private weak var page: WebPage? // Where the song came from, when that's a web screen
    @ObservationIgnored private let audio = AVPlayer()
    @ObservationIgnored private var watching: [NSObjectProtocol] = []
    @ObservationIgnored private var status: NSKeyValueObservation?
    @ObservationIgnored private var artwork: MPMediaItemArtwork?

    init() {
        audio.addPeriodicTimeObserver(forInterval: CMTime(value: 1, timescale: 5), queue: .main) { [weak self] time in
            MainActor.assumeIsolated { self?.moved(to: time.seconds) }
        }
        status = audio.observe(\.timeControlStatus) { [weak self] _, _ in
            Task { @MainActor in self?.changed() }
        }
        let center = NotificationCenter.default
        watching.append(center.addObserver(forName: AVPlayerItem.didPlayToEndTimeNotification, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.ended() }
        })
        addRemote()
    }

    var part: Double { length > 0 ? time / length : 0 }
    var upNext: ArraySlice<Song> { place.map { queue[($0 + 1)...] } ?? [] }
    var canShuffle: Bool { page == nil && queue.count > 2 }
    var hasNext: Bool { page != nil || !upNext.isEmpty || (repeats == .all && queue.count > 1) }
    private var place: Int? { queue.firstIndex { $0.id == song?.id } }

    func isOn(_ other: Song) -> Bool { song != nil && (song?.id == other.id || song?.preview == other.preview) }

    // MARK: Playing

    // Plays a song and then the rest of its list, or pauses it if it's already on.
    // Without a list, it's one from the queue. Songs that come without a preview get theirs looked up first.
    func toggle(_ next: Song, in list: [Song]?) {
        if isOn(next) { return isPlaying ? pause() : resume() }
        guard next.preview != nil else { return find(next, in: list) }
        if let list {
            leavePage()
            var seen = Set<URL>()
            order = list.filter { $0.preview.map { seen.insert($0).inserted } ?? false }
            if !order.contains(where: { $0.id == next.id }) { order.insert(next, at: 0) }
            queue = isShuffled ? mixed(next) : order
        }
        start(next)
    }

    private func find(_ next: Song, in list: [Song]?) {
        looking = next.id
        Task {
            let found = try? await AppleMusic.addPreviews(to: [next], by: next.artist).first
            guard looking == next.id else { return } // They picked another meanwhile
            looking = nil
            guard let found, found.preview != nil else { return missing += 1 }
            toggle(found, in: list?.map { $0.id == found.id ? found : $0 })
        }
    }

    private func mixed(_ first: Song) -> [Song] { [first] + order.filter { $0.id != first.id }.shuffled() }

    func shuffle() {
        guard let song else { return }
        isShuffled.toggle()
        queue = isShuffled ? mixed(song) : order
    }

    func changeRepeat() { repeats = repeats == .off ? .all : repeats == .all ? .one : .off }

    func play(_ list: [Song]) {
        guard let first = list.first(where: { $0.preview != nil }) else { return }
        if isOn(first) { return resume() }
        toggle(first, in: list)
    }

    func pause() {
        audio.pause()
        page?.tell("pause")
    }

    func resume() {
        guard song != nil else { return }
        if length > 0, time >= length - 0.3 { seek(to: 0) }
        activate()
        audio.play()
        page?.tell("play")
    }

    func skip(_ step: Int) {
        if step < 0, time > 3 { return seek(to: 0) }
        if let page { return page.tell(step > 0 ? "nexttrack" : "previoustrack") }
        guard let place else { return }
        if queue.indices.contains(place + step) { return start(queue[place + step]) }
        guard repeats == .all, let other = step > 0 ? queue.first : queue.last else { return seek(to: 0) }
        start(other)
    }

    func seek(to seconds: Double) {
        time = seconds
        audio.seek(to: CMTime(seconds: seconds, preferredTimescale: 600), toleranceBefore: .zero, toleranceAfter: .zero)
        showNow()
    }

    func close() {
        pause()
        leavePage()
        audio.replaceCurrentItem(with: nil)
        song = nil
        queue = []
        isOpen = false
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
    }

    // MARK: From the web screens

    func play(_ next: Song, from page: WebPage) {
        if self.page !== page { leavePage() }
        self.page = page
        if isOn(next) {
            activate()
            return audio.play()
        }
        queue = [next]
        order = [next]
        start(next)
    }

    func pause(from page: WebPage) {
        if self.page === page { audio.pause() }
    }

    // The page is back in sight, and may think its song is paused.
    func remind(_ page: WebPage) {
        if self.page === page, isPlaying { page.tell("play") }
    }

    // A video started somewhere, so the music stops.
    func makeWay() { if isPlaying { pause() } }

    private func leavePage() {
        page?.tell("pause")
        page = nil
    }

    // MARK: Inside

    private func activate() { try? AVAudioSession.sharedInstance().setActive(true) }

    private func start(_ next: Song) {
        guard let preview = next.preview else { return }
        song = next
        time = 0
        length = 30
        artwork = nil
        if page == nil { played(next) } // The site notes its own
        activate()
        let item = AVPlayerItem(url: preview)
        audio.replaceCurrentItem(with: item)
        audio.play()
        showNow()
        Task {
            if let found = try? await item.asset.load(.duration).seconds, found.isFinite, found > 0, song == next {
                length = found
                showNow()
            }
        }
        Task {
            guard let picture = await Pictures.load(next.image?.cover(.large)) else { return }
            let found = await ArtColors.read(picture)
            guard song == next else { return }
            withAnimation(.easeInOut(duration: 0.8)) { colors = found }
            artwork = Self.toArtwork(picture)
            showNow()
        }
    }

    // iOS asks for the picture away from the main thread, so this can't belong to the player.
    nonisolated private static func toArtwork(_ picture: UIImage) -> MPMediaItemArtwork {
        MPMediaItemArtwork(boundsSize: picture.size) { @Sendable _ in picture }
    }

    private func moved(to seconds: Double) {
        if seconds.isFinite, song != nil { time = seconds }
    }

    private func changed() {
        isPlaying = audio.timeControlStatus != .paused && song != nil
        isLoading = audio.timeControlStatus == .waitingToPlayAtSpecifiedRate
        showNow()
    }

    private func ended() {
        if let page {
            audio.pause()
            seek(to: 0)
            return page.tell("ended")
        }
        if repeats == .one {
            seek(to: 0)
            return audio.play()
        }
        guard hasNext else {
            audio.pause()
            return seek(to: 0)
        }
        time = 0
        skip(1)
    }

    // The lock screen, Control Center and headphones.
    private func showNow() {
        guard let song else { return }
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: song.name, MPMediaItemPropertyArtist: song.artist, MPMediaItemPropertyPlaybackDuration: length,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: time, MPNowPlayingInfoPropertyPlaybackRate: audio.rate,
        ]
        if let artwork { info[MPMediaItemPropertyArtwork] = artwork }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }

    private func addRemote() {
        let remote = MPRemoteCommandCenter.shared()
        func on(_ command: MPRemoteCommand, _ action: @escaping @MainActor (Player, MPRemoteCommandEvent) -> Void) {
            command.addTarget { [weak self] event in
                MainActor.assumeIsolated {
                    guard let self, self.song != nil else { return .noSuchContent }
                    action(self, event)
                    return .success
                }
            }
        }
        on(remote.playCommand) { player, _ in player.resume() }
        on(remote.pauseCommand) { player, _ in player.pause() }
        on(remote.togglePlayPauseCommand) { player, _ in player.isPlaying ? player.pause() : player.resume() }
        on(remote.nextTrackCommand) { player, _ in player.skip(1) }
        on(remote.previousTrackCommand) { player, _ in player.skip(-1) }
        on(remote.changePlaybackPositionCommand) { player, event in
            if let event = event as? MPChangePlaybackPositionCommandEvent { player.seek(to: event.positionTime) }
        }
    }
}
