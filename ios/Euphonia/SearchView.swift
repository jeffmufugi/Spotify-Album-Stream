import SwiftUI

struct SearchView: View {
    @State private var text = ""
    @State private var chosen: Site.SearchKind?
    @State private var found: Site.Found?
    @State private var foundFor = ""
    @State private var hasFailed = false
    @State private var asks = 0 // Goes up to open the keyboard
    @Environment(AppModel.self) private var app

    private var query: String { text.trimmingCharacters(in: .whitespaces).lowercased() }
    private var kind: Site.SearchKind { chosen ?? (query.isEmpty ? nil : found?.best) ?? .artists }
    private let columns = [GridItem(.flexible(), spacing: 14), GridItem(.flexible(), spacing: 14)]

    var body: some View {
        ScrollViewReader { page in
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    Text("SEARCH").padding(.top, 16).id("top")
                    SearchField(text: $text, asks: asks)
                    HStack(spacing: 10) {
                        ForEach(Site.SearchKind.allCases, id: \.self) { option in
                            Button(option.rawValue) { chosen = option }.buttonStyle(Pill(isOn: kind == option)).accessibilityAddTraits(kind == option ? .isSelected : [])
                        }
                    }
                    .padding(.top, 18)
                    Rule().padding(.top, 24)
                    Text(query.isEmpty ? "TRENDING NOW:" : "RESULTS:").padding(.top, 22).padding(.bottom, 14)
                }
                .padding(.horizontal, 16)
                results
            }
            .scrollDismissesKeyboard(.immediately)
            .page()
            .onChange(of: app.tops[.search]) {
                withAnimation { page.scrollTo("top", anchor: .top) }
                asks += 1
            }
        }
        .toolbarVisibility(.hidden, for: .navigationBar)
        .sensoryFeedback(.selection, trigger: kind)
        .task(id: query) { await search() }
    }

    @ViewBuilder private var results: some View {
        if query.isEmpty {
            grid(app.charts?.trending ?? []) { AlbumCard(album: $0, width: nil) }
        } else if let found, foundFor == query {
            switch kind {
            case .artists where !found.artists.isEmpty: grid(found.artists) { FaceCard(face: $0) }
            case .albums where !found.albums.isEmpty: grid(found.albums) { AlbumCard(album: $0, width: nil) }
            case .songs where !found.songs.isEmpty: SongList(songs: found.songs)
            default: Text("No \(kind.rawValue) found.").frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 16)
            }
        } else {
            VStack(alignment: .leading, spacing: 14) {
                Text(hasFailed ? "Search isn't working right now. Please try again later." : query.count < 2 ? "Keep typing…" : "Searching…")
                if hasFailed { Button("try again") { Task { await search() } }.buttonStyle(Pill()) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 16)
        }
    }

    private func grid<Item: Identifiable>(_ items: [Item], @ViewBuilder card: @escaping (Item) -> some View) -> some View {
        LazyVGrid(columns: columns, alignment: .leading, spacing: 24) { ForEach(items) { card($0) } }.padding(.horizontal, 16)
    }

    // Once typing pauses. The pause is as long as the site's.
    private func search() async {
        hasFailed = false
        let query = query
        guard query.count > 1, query != foundFor else { return }
        try? await Task.sleep(for: .seconds(0.3))
        guard !Task.isCancelled else { return }
        do {
            let answer = try await Site.search(query)
            guard !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.25)) { (found, foundFor) = (answer, query) }
        } catch {
            if !Task.isCancelled { hasFailed = true }
        }
    }
}

struct SearchField: View {
    @Binding var text: String
    let asks: Int
    var hint = "SONG OR ARTIST"
    var label = "Search artists, albums and songs"
    @State private var typed = ""
    @State private var isTyping = false
    @State private var box = Box.Handle()

    var body: some View {
        HStack {
            Box(typed: $typed, isTyping: $isTyping, asks: asks, hint: hint, label: label, handle: box).frame(height: 50)
            if !typed.isEmpty {
                Button { box.clear() } label: { IconView(.close, size: 18).frame(width: 40, height: 44).contentShape(.rect) }.buttonStyle(Pressed()).accessibilityLabel("Clear")
            }
        }
        .padding(.top, 2).padding(.bottom, 8)
        .overlay(alignment: .bottom) { (isTyping ? Color.ink : .rule).frame(height: 1) }
        .task(id: typed) {
            if !typed.isEmpty { try? await Task.sleep(for: .seconds(0.3)) }
            if !Task.isCancelled { text = typed }
        }
    }
}

// UIKit's own text box. SwiftUI's writes its text back as the page redraws, which lost letters typed quickly.
private struct Box: UIViewRepresentable {
    @Binding var typed: String
    @Binding var isTyping: Bool
    let asks: Int
    let hint: String
    let label: String
    let handle: Handle

    @MainActor final class Handle {
        weak var field: UITextField?
        func clear() {
            field?.text = ""
            field?.sendActions(for: .editingChanged)
            field?.becomeFirstResponder()
        }
    }

    func makeUIView(context: Context) -> UITextField {
        let box = UITextField()
        let look: [NSAttributedString.Key: Any] = [.font: UIFont(name: "InterTight-SemiBold", size: 42) ?? .systemFont(ofSize: 42, weight: .semibold), .kern: -1.5, .foregroundColor: UIColor(.ink)]
        box.defaultTextAttributes = look
        box.attributedPlaceholder = NSAttributedString(string: hint, attributes: look.merging([.foregroundColor: UIColor(white: 0.706, alpha: 1)]) { $1 })
        box.autocapitalizationType = .allCharacters
        box.autocorrectionType = .no
        box.spellCheckingType = .no
        box.returnKeyType = .search
        box.accessibilityLabel = label
        box.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        box.delegate = context.coordinator
        handle.field = box
        box.addTarget(context.coordinator, action: #selector(Listener.changed), for: .editingChanged)
        return box
    }

    func updateUIView(_ box: UITextField, context: Context) {
        let listener = context.coordinator
        listener.box = self
        if listener.asks != asks {
            listener.asks = asks
            Task { box.becomeFirstResponder() }
        }
    }

    func makeCoordinator() -> Listener { Listener(self) }

    @MainActor final class Listener: NSObject, UITextFieldDelegate {
        var box: Box
        var asks: Int
        init(_ box: Box) { (self.box, asks) = (box, box.asks) }

        @objc func changed(_ field: UITextField) { box.typed = field.text ?? "" }
        func textFieldDidBeginEditing(_ field: UITextField) { box.isTyping = true }
        func textFieldDidEndEditing(_ field: UITextField) { box.isTyping = false }
        func textFieldShouldReturn(_ field: UITextField) -> Bool { field.resignFirstResponder() }
    }
}

struct FaceCard: View {
    let face: Artist.Face
    var route: Route?

    var body: some View {
        NavigationLink(value: route ?? .artist(face.ref)) {
            VStack(alignment: .leading, spacing: 8) {
                Picture(url: face.image).aspectRatio(1, contentMode: .fit)
                Text(face.name).lineLimit(1)
            }
        }
        .buttonStyle(Pressed())
    }
}
