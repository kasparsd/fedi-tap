import Foundation

/// What an atproto link names: an account (`actor`, a handle or DID) and, for a post, its record key.
public struct AtLink: Sendable, Hashable {
    /// A handle (`alice.example.com`) or a DID, lower-cased when a handle.
    public var actor: String
    /// The record key of a post, or `nil` for an account.
    public var rkey: String?

    public init(actor: String, rkey: String? = nil) {
        self.actor = actor
        self.rkey = rkey
    }
}

/// The post collection's name.
let atPostCollection = "app.bsky.feed.post"

/// The web clients whose profile and post pages are links to atproto accounts and posts.
let atClientHosts: Set<String> = ["bsky.app"]

private func isDID(_ text: String) -> Bool {
    text.wholeMatch(of: #/did:(?:plc:[a-z2-7]{24}|web:[a-z0-9.-]+)/#) != nil
}

private func isHandle(_ text: String) -> Bool {
    text.wholeMatch(of: #/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?/#) != nil
}

private func isRecordKey(_ text: String) -> Bool {
    text.wholeMatch(of: #/[A-Za-z0-9._:~-]{1,512}/#) != nil
}

/// A handle (`alice.example.com`) or a DID, lower-cased for a handle, or `nil` when the text is neither.
public func atIdentifier(_ value: String?) -> String? {
    var text = (value ?? "").trimmed
    if text.hasPrefix("@") { text.removeFirst() }
    guard text.utf16.count <= 253 else { return nil }
    if isDID(text) { return text }
    let lower = text.lowercased()
    return isHandle(lower) ? lower : nil
}

/// What an atproto link names. It reads a web client's profile and post pages
/// (`https://bsky.app/profile/alice.example/post/3k…`) and `at://` addresses of an account or a post.
/// Anything else, a record of another kind included, is `nil`.
public func parseAtLink(_ value: String?) -> AtLink? {
    guard let value else { return nil }
    let text = value.trimmed
    if text.lowercased().hasPrefix("at://") {
        let parts = text.dropFirst(5).split(separator: "/", omittingEmptySubsequences: false).map(String.init)
        guard let first = parts.first, let actor = atIdentifier(first), parts.count <= 3 else { return nil }
        let collection = parts.count > 1 ? parts[1] : nil
        let rkey = parts.count > 2 ? parts[2] : nil
        if collection == nil || (collection == "" && rkey == nil) { return AtLink(actor: actor) }
        guard collection == atPostCollection, let rkey, isRecordKey(rkey) else { return nil }
        return AtLink(actor: actor, rkey: rkey)
    }
    guard let url = httpsURL(text), let host = url.host, atClientHosts.contains(host) else { return nil }
    let parts = url.path.split(separator: "/", omittingEmptySubsequences: false).dropFirst().map(String.init)
    let profile = parts.first
    let rawActor = parts.count > 1 ? parts[1] : ""
    let post = parts.count > 2 ? parts[2] : nil
    let rkey = parts.count > 3 ? parts[3] : nil
    let rest = parts.dropFirst(4)
    guard profile == "profile", let actor = atIdentifier(rawActor.removingPercentEncoding ?? rawActor) else { return nil }
    if post == nil || (post == "" && rkey == nil) { return AtLink(actor: actor) }
    guard post == "post", let rkey, isRecordKey(rkey), rest.allSatisfy({ $0.isEmpty }) else { return nil }
    return AtLink(actor: actor, rkey: rkey)
}

/// An `at://` URI of a record: `at://did:plc:…/app.bsky.feed.post/3k…`.
public struct AtURI: Sendable, Hashable, Codable {
    public var did: String
    public var collection: String
    public var rkey: String

    public init(did: String, collection: String, rkey: String) {
        self.did = did
        self.collection = collection
        self.rkey = rkey
    }

    /// Reads a record address, or `nil` when the text isn't one (the repository must be a DID).
    public init?(_ text: String?) {
        guard let text,
            let match = text.wholeMatch(of: #/at://(did:[a-z0-9:]+)/([A-Za-z0-9.]+)/([A-Za-z0-9._:~-]+)/#)
        else { return nil }
        self.init(did: String(match.output.1), collection: String(match.output.2), rkey: String(match.output.3))
    }

    /// The address as text.
    public var uri: String { "at://\(did)/\(collection)/\(rkey)" }
}
