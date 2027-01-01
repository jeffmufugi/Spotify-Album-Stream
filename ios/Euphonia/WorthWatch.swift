import SwiftUI

// Five videos a day to call "worth it" or "skip it", with a reason to press play from real numbers, as on the site
// (fiveVideos.js).
enum FiveVideos {
    struct Votes { var worth: Int; var skip: Int }
    static let aDay = 5
    private static let fewestVotes = 10 // Fewer than this say little

    private static func say(_ views: Int) -> String {
        func short(_ number: Double) -> String { number.formatted(.number.precision(.significantDigits(1...2)).locale(Locale(identifier: "en_US"))) }
        return views >= 1_000_000_000 ? "\(short(Double(views) / 1e9)) billion" : views >= 1_000_000 ? "\(short(Double(views) / 1e6)) million" : short(Double(views))
    }

    static func why(_ views: Int, _ published: Date, now: Date = .now) -> String {
        let hours = now.timeIntervalSince(published) / 3600, days = max(1, Int((hours / 24).rounded()))
        let time = days == 1 ? "a day" : "\(days) days"
        if hours < 30 { return views >= 100_000 ? "\(say(views)) views on day one." : "Just out. You’re early." }
        if views >= 100_000 { return "\(say(views)) views in \(time)." }
        return views > 0 ? "Only \(say(views)) views in \(time). Hidden gem?" : "Out for \(time)."
    }

    // "Drake - Take Care" is by "Drake". Without a dash it's the channel's.
    static func artist(_ title: String, _ channel: String) -> String {
        title.firstMatch(of: #/\s[-–—]\s+/#).map { title[..<$0.range.lowerBound].trimmingCharacters(in: .whitespaces) } ?? channel.replacing(#/VEVO$/#.ignoresCase(), with: "")
    }

    // The server's best first, each artist once, without the ones they called before.
    static func pick<Video>(_ videos: [Video], _ called: [String], _ about: (Video) -> (id: String, title: String, channel: String)) -> [Video] {
        var seen = Set<String>()
        return Array(videos.filter { let (id, title, channel) = about($0); return !called.contains(id) && seen.insert(artist(title, channel).lowercased()).inserted }.prefix(aDay))
    }

    // How many of a hundred say it's worth it, or nothing when too few said anything.
    static func share(_ votes: Votes?) -> Int? {
        guard let votes, votes.worth + votes.skip >= fewestVotes else { return nil }
        return Int((Double(votes.worth) / Double(votes.worth + votes.skip) * 100).rounded())
    }
}

// What this phone called. The database only keeps how many said each (supabase/votes.sql).
@MainActor
enum VideoCalls {
    struct Today: Codable {
        var day = ""
        var videos: [Clip] = []
        var calls: [String: Bool] = [:]
        var called: [String] = [] // Every day's
    }
    private static let key = "videoCalls", mostKept = 200

    private static func read() -> Today { UserDefaults.standard.data(forKey: key).flatMap { try? JSONDecoder().decode(Today.self, from: $0) } ?? Today() }
    private static func write(_ today: Today) { if let data = try? JSONEncoder().encode(today) { UserDefaults.standard.set(data, forKey: key) } }

    // Today's videos hold still all day, whatever comes out.
    static func start(_ found: [Clip]) -> Today {
        let kept = read(), today = Calendar.current.startOfDay(for: .now).ISO8601Format()
        if kept.day == today, !kept.videos.isEmpty { return kept }
        let next = Today(day: today, videos: FiveVideos.pick(found, kept.called) { ($0.id, $0.title, $0.show) }, called: kept.called)
        if !next.videos.isEmpty { write(next) }
        return next
    }

    static func call(_ id: String, _ isWorth: Bool, _ account: Account) async -> FiveVideos.Votes? {
        var kept = read()
        kept.calls[id] = isWorth
        kept.called = Array(([id] + kept.called).prefix(mostKept))
        write(kept)
        return (try? await account.read("call_video", ["which": id, "is_worth": isWorth])).flatMap(votes)
    }

    static func fetch(_ ids: [String], _ account: Account) async -> [String: FiveVideos.Votes] {
        guard let json = try? await account.read("see_calls", ["which": ids]) else { return [:] }
        return ids.reduce(into: [:]) { $0[$1] = votes(json[$1]) }
    }

    private static func votes(_ json: JSON) -> FiveVideos.Votes? { json.worth.number.map { .init(worth: $0, skip: json.skip.number ?? 0) } }
}

// One video at a time, played right there, then their call. It ends with their picks.
struct WorthWatchPart: View {
    let clips: [Clip]
    let isYours: (Clip) -> Bool
    @State private var today = VideoCalls.Today()
    @State private var verdict: String? // The one just called
    @State private var votes: [String: FiveVideos.Votes] = [:]
    @State private var hasAnswer = false
    @State private var again: String? // One of their picks, to watch after all
    @State private var playing: String?
    @State private var dragged: (id: String, x: CGFloat)? // Under the finger
    @State private var isLeaving = false
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player

    private var left: [Clip] { today.videos.filter { today.calls[$0.id] == nil } }
    private var current: Clip? { today.videos.first { $0.id == again ?? verdict } ?? left.first }
    private var waits: Bool { verdict != nil && playing == nil } // Someone who's still watching goes on themselves

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            if !today.videos.isEmpty {
                HStack(spacing: 4) {
                    Text("WORTH THE WATCH?").headline(32).accessibilityAddTraits(.isHeader)
                    Spacer()
                    ForEach(today.videos) { Capsule().fill(today.calls[$0.id] == nil ? Color.rule : .ink).frame(width: 12, height: 4) }.accessibilityHidden(true)
                }
                .padding(.horizontal, 16)
                if let current {
                    video(current).id(current.id).transition(.asymmetric(insertion: .move(edge: .trailing).combined(with: .opacity), removal: .opacity))
                } else { ending }
            }
        }
        .clipped()
        .onChange(of: clips, initial: true) { if today.videos.isEmpty || again == nil && verdict == nil && playing == nil { today = VideoCalls.start(clips) } }
        .onChange(of: player.isPlaying) { if player.isPlaying { playing = nil } } // Not two sounds at once
        .onChange(of: app.tab) { playing = nil }
        .task(id: waits) {
            guard waits, (try? await Task.sleep(for: .seconds(2.8))) != nil else { return }
            next()
        }
        .task(id: today.videos.isEmpty || !left.isEmpty) {
            if !today.videos.isEmpty, left.isEmpty { votes.merge(await VideoCalls.fetch(today.videos.map(\.id), app.account)) { $1 } }
        }
    }

    private func video(_ clip: Clip) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            if playing == clip.id { Screen(url: YouTube.player(clip.id), still: clip.image, isOn: true) } else {
                Button { player.makeWay(); playing = clip.id } label: {
                    Picture(url: clip.image).aspectRatio(16 / 9, contentMode: .fit).overlay(alignment: .bottomLeading) { PlayBadge(size: 64).padding(16) }
                        .overlay { if let way = way(clip) { Color.black.opacity(0.45).overlay { Text(way).font(.inter(44)).tracking(-2.4).foregroundStyle(.white) } } }.contentShape(.rect)
                }
                .buttonStyle(Pressed()).accessibilityLabel("Play \(clip.title)").gesture(swipe(clip))
            }
            VStack(alignment: .leading, spacing: 8) {
                if isYours(clip) { RainbowText("You follow them") }
                Text(FiveVideos.why(clip.views ?? 0, clip.published)).font(.inter(34)).tracking(-1.5).fixedSize(horizontal: false, vertical: true)
                Text(clip.title)
                if verdict == clip.id, let isWorth = today.calls[clip.id] {
                    Text("\(Text(isWorth ? "Worth it." : "Skipped.").bold()) \(hasAnswer ? said(clip) : "")").font(.inter(18)).padding(.top, 10)
                }
                Flow {
                    if again != nil {
                        Button("back to your picks", action: next).buttonStyle(Pill(isOn: true))
                        KeepButton(item: .clip(clip), isPill: true)
                    } else if verdict != nil {
                        Button(left.isEmpty ? "see your picks" : "next video", action: next).buttonStyle(Pill(isOn: true))
                        KeepButton(item: .clip(clip), isPill: true)
                    } else {
                        Button("← skip it") { call(clip, false) }.buttonStyle(Pill()).accessibilityLabel("Skip it")
                        Button("worth it →") { call(clip, true) }.buttonStyle(Pill(isOn: true)).accessibilityLabel("Worth it")
                    }
                }
                .padding(.top, 10)
            }
            .padding(.horizontal, 16).padding(.top, 18).frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(.rect).gesture(swipe(clip))
        }
        .rotationEffect(.degrees(Double(offset(clip)) / 60)).offset(x: offset(clip))
        .sensoryFeedback(.success, trigger: verdict) { $1 != nil }
    }

    private var ending: some View {
        let worth = today.videos.filter { today.calls[$0.id] == true }
        let winner = today.videos.compactMap { clip in FiveVideos.share(votes[clip.id]).map { (clip: clip, share: $0) } }.filter { $0.share >= 50 }.max { $0.share < $1.share }
        return VStack(alignment: .leading, spacing: 0) {
            Text(worth.isEmpty ? "Nothing made the cut today." : "\(worth.count) of \(today.videos.count) made the cut.").font(.inter(34)).tracking(-1.5).fixedSize(horizontal: false, vertical: true)
            Text(winner.map { "Everyone’s favorite: \($0.clip.title), with \($0.share)% saying it’s worth it." } ?? "New ones tomorrow.").padding(.top, 8).padding(.bottom, 16)
            ForEach(today.videos) { clip in
                let isWorth = today.calls[clip.id] == true
                Rule()
                Button { withAnimation(.easeInOut(duration: 0.4)) { again = clip.id } } label: {
                    HStack(spacing: 12) {
                        Picture(url: clip.image).frame(width: 84, height: 47).opacity(isWorth ? 1 : 0.45)
                        Text(clip.title).lineLimit(2).multilineTextAlignment(.leading).opacity(isWorth ? 1 : 0.45)
                        Spacer(minLength: 0)
                        VStack(alignment: .trailing, spacing: 2) {
                            Text(isWorth ? "worth it" : "skipped")
                            if let share = FiveVideos.share(votes[clip.id]) { Text("\(share)% worth it").font(.mono(14, light: true)).foregroundStyle(.soft) }
                        }
                        .fixedSize()
                    }
                    .padding(.vertical, 10).contentShape(.rect).accessibilityElement(children: .combine)
                }
                .buttonStyle(Pressed())
            }
            if !worth.isEmpty {
                ShareLink(item: "Worth the watch today: \(worth.map(\.title).joined(separator: ", "))\n\(Site.address("/culture").absoluteString)") { PillLabel("share your picks", .share, isFirst: true) }
                    .buttonStyle(Pill(isOn: true)).padding(.top, 14)
            }
        }
        .padding(.horizontal, 16)
    }

    private func offset(_ clip: Clip) -> CGFloat { dragged?.id == clip.id ? dragged?.x ?? 0 : 0 }
    // What letting go would say
    private func way(_ clip: Clip) -> String? {
        let x = offset(clip)
        return again == nil && verdict == nil && abs(x) > 24 ? (x > 0 ? "worth it" : "skip it") : nil
    }

    // The video follows the finger: right is worth it, left skips it, and the next one is there at once. One that's called
    // already just goes.
    private func swipe(_ clip: Clip) -> Swipe {
        Swipe { x in
            if !isLeaving { dragged = (clip.id, x) }
        } onEnd: { x, speed in
            guard !isLeaving else { return }
            guard abs(x) > 80 || abs(x) > 40 && abs(speed) > 400 && (speed > 0) == (x > 0) else { return withAnimation(.spring(duration: 0.3)) { dragged = (clip.id, 0) } }
            isLeaving = true
            withAnimation(.easeOut(duration: 0.16)) { dragged = (clip.id, x > 0 ? 500 : -500) } completion: {
                isLeaving = false
                if again != nil || verdict != nil { next() } else { call(clip, x > 0, isSwiped: true) }
                dragged = nil
            }
        }
    }

    private func said(_ clip: Clip) -> String { FiveVideos.share(votes[clip.id]).map { "\($0)% say it’s worth it." } ?? "You’re one of the first to call it." }

    private func call(_ clip: Clip, _ isWorth: Bool, isSwiped: Bool = false) {
        guard isSwiped || !isLeaving && dragged?.x ?? 0 == 0 else { return } // Lifting the finger isn't a tap
        withAnimation(.easeOut(duration: 0.25)) {
            today.calls[clip.id] = isWorth
            verdict = isSwiped ? nil : clip.id
            if isSwiped { playing = nil }
            hasAnswer = false
        }
        Task {
            let found = await VideoCalls.call(clip.id, isWorth, app.account)
            if let found { votes[clip.id] = found }
            if verdict == clip.id { withAnimation { hasAnswer = true } }
        }
    }

    private func next() { withAnimation(.easeInOut(duration: 0.45)) { (playing, verdict, again) = (nil, nil, nil) } }
}
