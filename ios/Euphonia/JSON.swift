import Foundation

// Reads an answer without spelling out its whole shape: json.data.album.name.text
@dynamicMemberLookup
struct JSON {
    let value: Any?
    init(_ value: Any?) { self.value = value }
    init(data: Data) throws { value = try JSONSerialization.jsonObject(with: data) }

    subscript(dynamicMember key: String) -> JSON { self[key] }
    subscript(key: String) -> JSON { JSON((value as? [String: Any])?[key]) }
    var list: [JSON] { (value as? [Any])?.map(JSON.init) ?? [] }
    var first: JSON { JSON((value as? [Any])?.first) }
    var text: String? { (value as? String).flatMap { $0.isEmpty ? nil : $0 } }
    var number: Int? { (value as? NSNumber)?.intValue ?? (value as? String).flatMap { Int($0) } }
    var asURL: URL? { text.flatMap { URL(string: $0) } }
    var exists: Bool { value != nil && !(value is NSNull) }
    // A full date, or milliseconds since 1970
    var asDate: Date? {
        if let text { return try? Date(text, strategy: Date.ISO8601FormatStyle(includingFractionalSeconds: text.contains("."))) }
        return (value as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) }
    }
    // The end of "spotify:track:0yO9QD2Ga7eUzqnNYsSSPo"
    var uriID: String? { text?.split(separator: ":").last.map(String.init) }
}
