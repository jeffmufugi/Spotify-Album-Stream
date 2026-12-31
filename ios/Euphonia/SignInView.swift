import SwiftUI

// An email, the code sent to it, then a name if they don't have one yet. Once they're in, it's where they manage it.
struct SignInView: View {
    private enum Step { case email, code, name, manage }

    @State private var step: Step
    @State private var email = ""
    @State private var code = ""
    @State private var alias = ""
    @State private var isBusy = false
    @State private var problem: String?
    @State private var wait = 0
    @State private var isDeleting = false
    @FocusState private var isTyping: Bool
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    init(isSignedIn: Bool) { _step = State(initialValue: isSignedIn ? .manage : .email) }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Rainbow.line.frame(height: 3)
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .top) {
                    Text(title.uppercased()).headline(40).padding(.top, 14)
                    Spacer()
                    Button { dismiss() } label: { IconView(.close, size: 18).frame(width: 44, height: 44).contentShape(.rect) }.buttonStyle(Pressed()).offset(x: 12).accessibilityLabel("Close")
                }
                Text(.init(words)).lineSpacing(3).padding(.top, 12)
                field.padding(.top, 20)
                Text(problem ?? " ").foregroundStyle(Color(red: 0.7, green: 0.15, blue: 0.12)).font(.mono(15)).padding(.top, 10)
                buttons.padding(.top, 10)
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
            alias = app.library.name
            isTyping = step == .email
        }
        .task(id: wait) {
            guard wait > 0 else { return }
            try? await Task.sleep(for: .seconds(1))
            if !Task.isCancelled { wait -= 1 }
        }
        .confirmationDialog("Delete your account for good?", isPresented: $isDeleting, titleVisibility: .visible) {
            Button("Delete account", role: .destructive) { attempt { try await app.library.deleteAccount(); dismiss() } }
        } message: {
            Text("Your email and everything saved to the account go with it. What you kept stays on this phone.")
        }
    }

    private var title: String {
        switch step {
        case .email: "Sign in"
        case .code: "Check your email"
        case .name: "What’s your name?"
        case .manage: "Your account"
        }
    }
    private var words: String {
        switch step {
        case .email: "Your artists, songs and playlists stay with you here and on the site. New or coming back, we just email you a code. No password."
        case .code: "We sent a \(Account.codeLength)-digit code to \(address)."
        case .name: "Or any alias. It goes at the top of your page."
        case .manage: "Signed in as \(app.account.user?.email ?? ""). Your name, songs, playlists, artists and shows are saved to your account. Signing out takes them off this phone, and they're back when you sign in again."
        }
    }

    @ViewBuilder private var field: some View {
        VStack(spacing: 8) {
            switch step {
            case .email:
                TextField("you@email.com", text: $email).textContentType(.emailAddress).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
                    .submitLabel(.go).onSubmit(send).font(.mono(18))
            case .code:
                TextField(String(repeating: "0", count: Account.codeLength), text: $code).textContentType(.oneTimeCode).keyboardType(.numberPad).font(.mono(34))
                    .onChange(of: code) {
                        let digits = String(code.filter(\.isNumber).prefix(Account.codeLength))
                        if digits != code { code = digits }
                        if digits.count == Account.codeLength, !isBusy { enter() }
                    }
            case .name, .manage:
                TextField("Name or alias", text: $alias).textContentType(.nickname).autocorrectionDisabled().submitLabel(.done).onSubmit(rename).font(.mono(18))
                    .onChange(of: alias) { if alias.count > Library.longestName { alias = String(alias.prefix(Library.longestName)) } }
            }
            Color.ink.frame(height: 1)
        }
        .focused($isTyping)
        .id(step)
    }

    @ViewBuilder private var buttons: some View {
        Flow {
            switch step {
            case .email:
                Button(isBusy ? "one moment…" : "send my code", action: send).buttonStyle(Pill(isOn: true)).disabled(isBusy || !address.contains("@"))
            case .code:
                Button(isBusy ? "one moment…" : "sign in", action: enter).buttonStyle(Pill(isOn: true)).disabled(isBusy || code.count < Account.codeLength)
                Button(wait > 0 ? "new code in \(wait)" : "send a new code", action: send).buttonStyle(Pill()).disabled(wait > 0 || isBusy)
                Button("change email") { step = .email; problem = nil; isTyping = true }.buttonStyle(Pill()).disabled(isBusy)
            case .name:
                Button("that's me", action: rename).buttonStyle(Pill(isOn: true)).disabled(trimmed.isEmpty)
            case .manage:
                Button("save name", action: rename).buttonStyle(Pill(isOn: true)).disabled(trimmed.isEmpty || trimmed == app.library.name)
                Button(isBusy ? "one moment…" : "sign out") { attempt("Couldn't save your latest changes, so you're still signed in. Try again.") { try await app.library.signOut(); dismiss() } }.buttonStyle(Pill()).disabled(isBusy)
                Button("delete account") { isDeleting = true }.buttonStyle(Pill()).disabled(isBusy)
            }
        }
        if step == .email {
            Text("Your email is only for signing in. Other people never see it.").font(.mono(14, light: true)).foregroundStyle(.soft).padding(.top, 18)
        }
    }

    private var address: String { email.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var trimmed: String { alias.trimmingCharacters(in: .whitespacesAndNewlines) }

    private func send() {
        guard address.contains("@") else { return }
        attempt {
            try await app.account.sendCode(to: address)
            (step, code, wait) = (.code, "", 60)
            isTyping = true
        }
    }

    private func enter() {
        attempt {
            try await app.account.enter(code, for: address)
            try? await app.library.sync() // They're in, and it saves with the next change
            if app.library.name.isEmpty { step = .name; isTyping = true } else { dismiss() }
        }
    }

    private func rename() {
        guard !trimmed.isEmpty else { return }
        app.library.rename(trimmed)
        dismiss()
    }

    private func attempt(_ message: String? = nil, _ action: @escaping () async throws -> Void) {
        guard !isBusy else { return }
        isBusy = true
        problem = nil
        Task {
            do { try await action() } catch {
                problem = message ?? explain(error)
                code = ""
            }
            isBusy = false
        }
    }

    private func explain(_ error: Error) -> String {
        switch error {
        case Account.Problem.answered(429): "Too many tries. Wait a minute, then try again."
        case Account.Problem.answered(400..<500): step == .code ? "That code is wrong or has run out." : "Check that and try again."
        default: "Couldn't connect. Try again in a moment."
        }
    }
}
