import SwiftUI

// Album ratings, the same ones as the site (see reviewStore.js and ratingWords.js). Out of ten halves, so 7 is three
// and a half stars.
struct Ratings {
    var count: Int
    var average: Double
    var spread: [Int] // How many gave each, from half a star to five
    var mine: Int?
    var words: String // What they wrote with it
    var handle: String? // Their username, once they've picked one

    var score: String { String(format: "%.1f", average / 2) }
    var counted: String { count == 0 ? "Be the first to rate it" : "\(count.full) \(count == 1 ? "rating" : "ratings")" }

    static func meaning(_ stars: Int) -> String {
        ["Didn't like it", "A song or two", "Good, not great", "Keep coming back to it", "One of my favorites"][(stars + 1) / 2 - 1]
    }
    static func inWords(_ stars: Int) -> String { "\((Double(stars) / 2).formatted()) \(stars == 2 ? "star" : "stars")" }

    static func canRate(_ album: Album) -> Bool { album.artistID?.count == 22 && album.id.count == 22 && !album.name.isEmpty }

    // Every edition of an album shares its ratings. This has to come out exactly like the site's.
    static func key(_ album: Album) -> String {
        let bare = cut(album.name, #"\s*[(\[][^)\]]*\b(deluxe|expanded|edition|remaster(ed)?|bonus|anniversary|reissue|explicit|clean)\b[^)\]]*[)\]]|\s+-\s+(deluxe|expanded|remaster(ed)?)\b.*$"#)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        let title = bare.isEmpty ? album.name : bare
        var plain = cut(title.decomposedStringWithCompatibilityMapping, #" - (single|ep|from .*)$"#)
        plain = cut(plain, #"[(\[](feat|ft|with)\b.*?[)\]]"#).lowercased(with: Locale(identifier: "en")).replacingOccurrences(of: "&", with: "and")
        let kept = String(String.UnicodeScalarView(plain.unicodeScalars.filter {
            switch $0.properties.generalCategory {
            case .uppercaseLetter, .lowercaseLetter, .titlecaseLetter, .modifierLetter, .otherLetter, .decimalNumber, .letterNumber, .otherNumber: true
            default: false
            }
        }))
        return "\(album.artistID ?? "")/\(String(decoding: (kept.isEmpty ? title.lowercased() : kept).utf16.prefix(120), as: UTF16.self))"
    }

    private static func cut(_ text: String, _ pattern: String) -> String {
        text.replacingOccurrences(of: pattern, with: "", options: [.regularExpression, .caseInsensitive])
    }

    @MainActor static func fetch(_ album: Album, _ account: Account) async throws -> Ratings {
        let json = try await account.read("see_reviews", ["album": key(album)])
        guard let count = json.count.number else { throw Account.Problem.offline }
        return Ratings(count: count, average: (json.average.value as? NSNumber)?.doubleValue ?? 0, spread: json.spread.list.map { $0.number ?? 0 },
                       mine: json.mine.stars.number, words: json.mine.words.text ?? "", handle: json.handle.text)
    }

    @MainActor static func save(_ stars: Int, words: String, _ album: Album, _ account: Account) async throws {
        let info: [String: Any] = ["albumId": album.id, "name": album.name, "artist": album.artist, "artistId": album.artistID ?? "", "image": album.image?.cover(.large).absoluteString ?? ""]
        _ = try await account.call("save_review", ["album": key(album), "info": info, "stars": stars, "words": words])
    }

    static func explain(_ error: Error) -> String {
        if case Account.Problem.refused(let words) = error { return words }
        return "Couldn't connect. Try again in a moment."
    }
}

// Right under the album's name: what everyone gave it, from the first rating on, and stars to tap. The question becomes
// what their stars mean.
struct RatingRow: View {
    let album: Album
    var isShort = false // One line, with everyone's score in the note, so it's as high for each album
    var first: Int? // The stars they tapped before it was here
    @State private var ratings: Ratings?
    @State private var waiting: Int? // Tapped, but they have to sign in or pick a username first
    @State private var saving: Int?
    @State private var problem: String?
    @State private var isNaming = false
    @Environment(AppModel.self) private var app

    private var stars: Int? { saving ?? waiting ?? ratings?.mine }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Rule().padding(.bottom, 16)
            VStack(alignment: .leading, spacing: 18) {
                if !isShort, let ratings, ratings.count > 0 { score(ratings).transition(.opacity) }
                HStack(spacing: 14) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(stars.map(Ratings.meaning) ?? "How was it?").font(.inter(16)).tracking(-0.5).lineLimit(1).minimumScaleFactor(0.8)
                            .id(stars.map(Ratings.meaning)).transition(.opacity)
                        note.font(.mono(14, light: true)).foregroundStyle(.soft)
                    }
                    Spacer(minLength: 0)
                    StarPicker(stars: stars, isBusy: saving != nil, pick: rate)
                }
            }
        }
        .animation(.easeOut(duration: 0.3), value: stars)
        .animation(.easeOut(duration: 0.3), value: ratings?.count)
        .sensoryFeedback(.selection, trigger: stars)
        // Again when they sign in or out, as part of it is about them, and when they're back from the reviews
        .task(id: app.account.user?.id) {
            if let first, ratings == nil, waiting == nil { rate(first) }
            if isShort, ratings == nil { try? await Task.sleep(for: .seconds(0.3)) } // Not for each one they slide past
            if !Task.isCancelled { await load() }
        }
        .onAppear { if ratings != nil { Task { await load() } } }
        .onChange(of: app.isSigningIn) { if !app.isSigningIn, app.account.user == nil { waiting = nil } } // They changed their mind
        .sheet(isPresented: $isNaming, onDismiss: { waiting = nil }) {
            PickHandle { stars in
                try await Ratings.save(stars, words: ratings?.words ?? "", album, app.account)
                await load()
            } stars: { waiting }
        }
    }

    // Tapping it opens the reviews, on the site's own page.
    private func score(_ ratings: Ratings) -> some View {
        Button(action: openReviews) {
            HStack(alignment: .bottom, spacing: 14) {
                VStack(alignment: .leading, spacing: 5) {
                    Text(ratings.score).font(.inter(24).monospacedDigit()).tracking(-1).contentTransition(.numericText())
                    Text(ratings.counted).font(.mono(14, light: true)).foregroundStyle(.soft)
                }
                .fixedSize()
                bars(ratings).frame(width: 116, height: 26).padding(.bottom, 3)
                Spacer(minLength: 0)
            }
            .contentShape(.rect)
        }
        .buttonStyle(Pressed())
        .accessibilityLabel("\(ratings.score) out of 5, from \(ratings.counted)")
        .accessibilityHint("Opens the reviews")
    }

    // Their own is darker.
    private func bars(_ ratings: Ratings) -> some View {
        let top = Double(max(ratings.spread.max() ?? 1, 1))
        return GeometryReader { place in
            HStack(alignment: .bottom, spacing: 3) {
                ForEach(ratings.spread.indices, id: \.self) { index in
                    RoundedRectangle(cornerRadius: 1.5).fill(Color.ink.opacity(ratings.mine == index + 1 ? 0.5 : 0.16))
                        .frame(height: max(1, Double(ratings.spread[index]) / top * place.size.height))
                }
            }
            .frame(maxHeight: .infinity, alignment: .bottom)
        }
    }

    @ViewBuilder private var note: some View {
        if let problem {
            Text(problem).lineLimit(3)
        } else if let ratings, ratings.mine != nil {
            Button(action: openReviews) { Text(ratings.words.isEmpty ? "say why" : "edit your review").underline().padding(.vertical, 6).contentShape(.rect) }
                .buttonStyle(Pressed()).padding(.vertical, -6)
        } else {
            Text(ratings.map { $0.count == 0 ? $0.counted : isShort ? "\($0.score) from \($0.counted)" : "Tap to rate it" } ?? " ").lineLimit(1)
        }
    }

    private func openReviews() { app.show(.web("/album?id=\(album.id)")) }

    private func load() async {
        do {
            let found = try await Ratings.fetch(album, app.account)
            guard !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.3)) { ratings = found }
            problem = nil
        } catch {
            if !Task.isCancelled, ratings == nil { problem = "Couldn't load the ratings." }
            return
        }
        if waiting != nil, app.account.user != nil { goOn() }
    }

    private func rate(_ stars: Int) {
        guard saving == nil else { return }
        problem = nil
        waiting = stars
        if app.account.user == nil { app.isSigningIn = true } else if ratings == nil { Task { await load() } } else { goOn() }
    }

    // They're signed in, and it's known whether they have a username.
    private func goOn() {
        guard let stars = waiting, let ratings else { return }
        guard ratings.handle != nil else {
            Task { // One sheet at a time
                while app.isSigningIn { try? await Task.sleep(for: .milliseconds(200)) }
                try? await Task.sleep(for: .milliseconds(400))
                if waiting != nil { isNaming = true }
            }
            return
        }
        (saving, waiting) = (stars, nil)
        Task {
            do {
                try await Ratings.save(stars, words: ratings.words, album, app.account)
                await load()
            } catch { problem = Ratings.explain(error) }
            saving = nil
        }
    }
}

// Whole stars, as halves are too small for a finger. Tapping the same star again makes it a half.
struct StarPicker: View {
    let stars: Int?
    let isBusy: Bool
    let pick: (Int) -> Void

    var body: some View {
        HStack(spacing: 0) {
            ForEach(1...5, id: \.self) { star in
                let part = min(2, max(0, (stars ?? 0) - (star - 1) * 2))
                Button { pick(stars == star * 2 ? star * 2 - 1 : star * 2) } label: {
                    Star().fill(Color.ink.opacity(0.16))
                        .overlay { Star().fill(Color.ink).mask(alignment: .leading) { Rectangle().scaleEffect(x: Double(part) / 2, anchor: .leading) } }
                        .frame(width: 24, height: 24).padding(.horizontal, 4).padding(.vertical, 10).contentShape(.rect)
                }
            }
        }
        .padding(.trailing, -4)
        .buttonStyle(Pressed())
        .disabled(isBusy).opacity(isBusy ? 0.7 : 1)
        .accessibilityElement()
        .accessibilityLabel("Your rating")
        .accessibilityValue(stars.map(Ratings.inWords) ?? "None")
        .accessibilityAdjustableAction { way in
            let next = (stars ?? 0) + (way == .increment ? 1 : -1)
            if (1...10).contains(next) { pick(next) }
        }
    }
}

// Its points are softly rounded, from the same lines as the site's (Stars.jsx).
private struct Star: Shape {
    private static let points: [(line: CGPoint, bend: CGPoint, end: CGPoint)] = [
        (11.09, 2.89, 12, 1, 12.91, 2.89), (14.96, 7.18, 15.35, 7.99, 16.24, 8.11), (20.95, 8.74, 23.03, 9.02, 21.51, 10.46), (18.07, 13.74, 17.42, 14.36, 17.58, 15.25),
        (18.44, 19.92, 18.82, 21.98, 16.97, 20.99), (12.79, 18.73, 12, 18.3, 11.21, 18.73), (7.03, 20.99, 5.18, 21.98, 5.56, 19.92), (6.42, 15.25, 6.58, 14.36, 5.93, 13.74),
        (2.49, 10.46, 0.97, 9.02, 3.05, 8.74), (7.76, 8.11, 8.65, 7.99, 9.04, 7.18),
    ].map { (CGPoint(x: $0.0, y: $0.1), CGPoint(x: $0.2, y: $0.3), CGPoint(x: $0.4, y: $0.5)) }

    func path(in box: CGRect) -> Path {
        var path = Path()
        for (index, point) in Self.points.enumerated() {
            index == 0 ? path.move(to: point.line) : path.addLine(to: point.line)
            path.addQuadCurve(to: point.end, control: point.bend)
        }
        path.closeSubpath()
        return path.applying(CGAffineTransform(translationX: box.minX, y: box.minY).scaledBy(x: box.width / 24, y: box.height / 24))
    }
}

// Everyone who rates has a username, as it goes next to their reviews.
private struct PickHandle: View {
    let save: (Int) async throws -> Void
    let stars: () -> Int?
    @State private var handle = ""
    @State private var problem: String?
    @State private var isBusy = false
    @FocusState private var isTyping: Bool
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Rainbow.line.frame(height: 3)
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .top) {
                    Text("PICK A USERNAME").headline(34).padding(.top, 14)
                    Spacer()
                    Button { dismiss() } label: { IconView(.close, size: 18).frame(width: 44, height: 44).contentShape(.rect) }.buttonStyle(Pressed()).offset(x: 12).accessibilityLabel("Close")
                }
                Text("It goes next to your reviews, where anyone can see it. Your email never shows.").lineSpacing(3).padding(.top, 12)
                TextField("username", text: $handle).textInputAutocapitalization(.never).autocorrectionDisabled().submitLabel(.done).onSubmit(send).focused($isTyping).font(.mono(18)).padding(.top, 20)
                    .onChange(of: handle) { if handle.count > 20 { handle = String(handle.prefix(20)) } }
                Color.ink.frame(height: 1).padding(.top, 8)
                Text(problem ?? " ").foregroundStyle(Color(red: 0.7, green: 0.15, blue: 0.12)).font(.mono(15)).padding(.top, 10)
                Button(isBusy ? "one moment…" : "save my rating", action: send).buttonStyle(Pill(isOn: true)).disabled(isBusy || handle.isEmpty).padding(.top, 10)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 24).padding(.top, 14)
        }
        .font(.mono(16))
        .foregroundStyle(.ink)
        .background(Color.paper.ignoresSafeArea())
        .presentationDetents([.fraction(0.72), .large])
        .presentationCornerRadius(0)
        .presentationBackground(Color.paper)
        .onAppear {
            handle = String(app.library.name.lowercased().replacing(#/[^a-z0-9]+/#, with: "_").prefix(20)).trimmingCharacters(in: ["_"])
            isTyping = true
        }
    }

    private func send() {
        let wanted = handle.lowercased()
        guard !isBusy, let stars = stars() else { return }
        guard wanted.wholeMatch(of: #/[a-z0-9_]{3,20}/#) != nil else { return problem = "Use 3 to 20 letters, numbers or _." }
        (isBusy, problem) = (true, nil)
        Task {
            do {
                _ = try await app.account.call("claim_handle", ["wanted": wanted])
                try await save(stars)
                dismiss()
            } catch { problem = Ratings.explain(error) }
            isBusy = false
        }
    }
}
