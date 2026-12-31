import Foundation
import Security

// The same accounts as the site (see totalstreams/src/account.js): an email that gets a code, no password. The sign-in
// stays in the phone's keychain, and codes are never kept anywhere.
@MainActor @Observable
final class Account {
    struct User: Codable, Equatable { var id: String; var email: String? }
    struct Session: Codable {
        var access_token: String
        var refresh_token: String
        var expires_at: Double?
        var expires_in: Double?
        var user: User

        var isOld: Bool { (expires_at ?? 0) - Date.now.timeIntervalSince1970 < 300 }
    }
    enum Problem: Error { case signedOut, answered(Int), refused(String), offline } // Refused: the database says why, in plain words

    // Both are public by design: they're in every visitor's copy of the site, and the database decides who can reach what.
    nonisolated private static let address = URL(string: "https://muuwdqzzzpakmtsrgtjr.supabase.co")!
    nonisolated private static let key = "sb_publishable_ikFUO5p0cKTdb3IgWSVQJw_I4CPkWOl"
    static let codeLength = 6

    private(set) var user: User?
    private(set) var isAdmin = false
    @ObservationIgnored private var session: Session?
    @ObservationIgnored private var renewing: Task<Session, Error>?
    @ObservationIgnored var changed: () -> Void = {} // Someone signed in or out, or the sign-in was renewed

    init() {
        session = Keychain.read().flatMap { try? JSONDecoder().decode(Session.self, from: $0) }
        user = session?.user
    }

    // MARK: Signing in

    func sendCode(to email: String) async throws {
        _ = try await Self.send("auth/v1/otp", body: ["email": email, "create_user": true])
    }

    func enter(_ code: String, for email: String) async throws {
        let data = try await Self.send("auth/v1/verify", body: ["type": "email", "email": email, "token": code])
        try keep(data)
        await checkAdmin()
    }

    // Picks up a sign-in from the app's earlier version, which was only the site.
    func adopt(_ found: JSON) async {
        guard session == nil, let refresh = found.refresh_token.text else { return }
        if let data = try? await Self.send("auth/v1/token?grant_type=refresh_token", body: ["refresh_token": refresh]) { try? keep(data) }
        await checkAdmin()
    }

    func leave() async {
        let token = session?.access_token
        forget()
        if let token { _ = try? await Self.send("auth/v1/logout?scope=local", body: [:], token: token) }
    }

    func delete() async throws {
        _ = try await call("delete_account")
        forget()
    }

    private func keep(_ data: Data) throws {
        var next = try JSONDecoder().decode(Session.self, from: data)
        if next.expires_at == nil { next.expires_at = Date.now.timeIntervalSince1970 + (next.expires_in ?? 3600) }
        session = next
        user = next.user
        if let saved = try? JSONEncoder().encode(next) { Keychain.write(saved) }
        changed()
    }

    private func forget() {
        session = nil
        user = nil
        isAdmin = false
        Keychain.delete()
        changed()
    }

    // MARK: Asking the database

    // A sign-in that still works, renewed when it's about to run out. Everyone who asks at once shares one renewal, as
    // each one can only be renewed once.
    func current() async throws -> Session {
        guard let session else { throw Problem.signedOut }
        guard session.isOld else { return session }
        if let renewing { return try await renewing.value }
        let task = Task { () throws -> Session in
            defer { renewing = nil }
            do {
                let data = try await Self.send("auth/v1/token?grant_type=refresh_token", body: ["refresh_token": session.refresh_token])
                guard self.session != nil else { throw Problem.signedOut } // They signed out meanwhile
                try keep(data)
            } catch Problem.answered(let status) where (400..<500).contains(status) && status != 429 {
                forget() // It ran out
                throw Problem.signedOut
            }
            guard let next = self.session else { throw Problem.signedOut }
            return next
        }
        renewing = task
        return try await task.value
    }

    func call(_ name: String, _ values: [String: Any] = [:]) async throws -> JSON {
        let data = try await Self.send("rest/v1/rpc/\(name)", body: values, token: current().access_token)
        return JSON(try? JSONSerialization.jsonObject(with: data, options: .fragmentsAllowed))
    }

    // The same, for what anyone may read
    func read(_ name: String, _ values: [String: Any]) async throws -> JSON {
        if session != nil { return try await call(name, values) }
        return JSON(try? JSONSerialization.jsonObject(with: try await Self.send("rest/v1/rpc/\(name)", body: values), options: .fragmentsAllowed))
    }

    func rows(_ path: String, method: String = "GET", body: [String: Any]? = nil) async throws -> [JSON] {
        let data = try await Self.send("rest/v1/\(path)", method: method, body: body, token: current().access_token)
        return JSON(try? JSONSerialization.jsonObject(with: data)).list
    }

    // The database decides who gets in. This only shows the way there.
    func checkAdmin() async {
        guard let id = user?.id, let answer = try? await call("is_admin"), user?.id == id else { return }
        isAdmin = answer.value as? Bool ?? false
    }

    private static func send(_ path: String, method: String = "POST", body: [String: Any]?, token: String? = nil) async throws -> Data {
        var request = URLRequest(url: URL(string: path, relativeTo: address)!, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        request.httpMethod = method
        request.setValue(key, forHTTPHeaderField: "apikey")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.setValue("return=representation", forHTTPHeaderField: "Prefer")
            request.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        guard let (data, response) = try? await URLSession.shared.data(for: request) else { throw Problem.offline }
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            if let answer = try? JSON(data: data), answer.code.text == "P0001", let words = answer.message.text { throw Problem.refused(words) }
            throw Problem.answered(status)
        }
        return data
    }

    // The sign-in for the web screens. They get a stand-in for the part that renews it, as only the app does that.
    var forWeb: [String: Any]? {
        guard let session else { return nil }
        return ["access_token": session.access_token, "refresh_token": "app", "token_type": "bearer", "expires_in": 3600,
                "expires_at": Int(session.expires_at ?? 0), "user": ["id": session.user.id, "email": session.user.email ?? "", "aud": "authenticated"]]
    }
}

private enum Keychain {
    private static let item: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: "euphonia", kSecAttrAccount: "account"]

    static func read() -> Data? {
        var found: CFTypeRef?
        SecItemCopyMatching(item.merging([kSecReturnData: true]) { $1 } as CFDictionary, &found)
        return found as? Data
    }
    static func write(_ data: Data) {
        delete()
        SecItemAdd(item.merging([kSecValueData: data, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]) { $1 } as CFDictionary, nil)
    }
    static func delete() { SecItemDelete(item as CFDictionary) }
}
