import Foundation

/// A post or a profile that a link points at, as one account's server sees it.
public struct Target: Sendable, Codable, Hashable, Identifiable {
    /// An opaque identifier from the backend. Never assume it is an HTTPS address: atproto's is an `at://` URI.
    public var id: String
    /// The page to read it on, else `nil` (then the `id` is the address).
    public var link: URL?
    /// Where the author's posts are listed (backend-specific), or `nil`.
    public var outbox: String?
    /// The author's identifier (an actor ID or a DID), or `nil` when it couldn't be verified.
    public var author: String?
    /// How to mention the author in text: `@dana@social.example`. Empty when unverified.
    public var mention: String
    /// True for a profile, false for a post.
    public var isActor: Bool
    /// The author's handle as shown.
    public var handle: String
    /// The author's display name.
    public var name: String
    /// The post's text (or the profile's summary), as plain text.
    public var excerpt: String
    /// The date as shown ("Nov 17, 2026"), or empty.
    public var date: String
    /// Who can see the post, or `nil` when it doesn't say (or this is a profile).
    public var visibility: Visibility?
    /// Whatever the target's own backend needs to act on it (a Mastodon status ID, an atproto `cid`).
    public var extras: [String: String]

    public init(
        id: String,
        link: URL? = nil,
        outbox: String? = nil,
        author: String? = nil,
        mention: String = "",
        isActor: Bool = false,
        handle: String = "",
        name: String = "",
        excerpt: String = "",
        date: String = "",
        visibility: Visibility? = nil,
        extras: [String: String] = [:]
    ) {
        self.id = id
        self.link = link
        self.outbox = outbox
        self.author = author
        self.mention = mention
        self.isActor = isActor
        self.handle = handle
        self.name = name
        self.excerpt = excerpt
        self.date = date
        self.visibility = visibility
        self.extras = extras
    }

    /// The page to open it on: `link`, else the ID when that is a web address.
    public var page: URL? {
        link ?? URL(string: id).flatMap { $0.scheme == "https" ? $0 : nil }
    }

    /// The backend-specific content identifier atproto calls `cid`, when the target has one.
    public var cid: String? { extras["cid"] }
}
