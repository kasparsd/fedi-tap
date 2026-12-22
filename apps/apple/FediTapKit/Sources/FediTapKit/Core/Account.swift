import Foundation

/// A signed-in account, without its secrets.
///
/// This is what syncs between a person's devices (through `AccountListStore`). Tokens are in the
/// `SecretStore` and never leave the device. `id` is neutral: the actor ID for the Fediverse, the DID for
/// atproto, so it is stable when an atproto account moves server.
public struct Account: Sendable, Codable, Hashable, Identifiable {
    /// A stable identifier from the account's backend: an actor ID or a DID.
    public var id: String
    /// The backend that holds the account (`Backend.type`).
    public var backend: String
    /// The handle as written to a person: `me@home.example`, or `@alice.bsky.social`.
    public var handle: String
    /// The address of the profile photo, if the account has one.
    public var avatar: URL?
    /// The server that holds the account. Requests carrying its token go only there.
    public var home: URL?
    /// The OAuth token address (for refreshing the token), when the backend uses one.
    public var tokenEndpoint: URL?
    /// The OAuth client ID the account signed in with.
    public var clientID: String?
    /// Addresses and settings that belong to the account's backend (an ActivityPub outbox, a proxy).
    public var details: [String: String]
    /// Links the account's server publishes for opening things on it, by intent.
    public var intents: [String: Intent]?
    /// What a new post starts as, when the server says.
    public var visibility: Visibility?
    /// What the server limits in a post, as it stated.
    public var limits: Limits?
    /// True when the session ended and the person must sign in again.
    public var needsReauth: Bool
    /// When the account's photo and links were last refreshed.
    public var refreshed: RefreshStamp?

    public init(
        id: String,
        backend: String,
        handle: String,
        avatar: URL? = nil,
        home: URL? = nil,
        tokenEndpoint: URL? = nil,
        clientID: String? = nil,
        details: [String: String] = [:],
        intents: [String: Intent]? = nil,
        visibility: Visibility? = nil,
        limits: Limits? = nil,
        needsReauth: Bool = false,
        refreshed: RefreshStamp? = nil
    ) {
        self.id = id
        self.backend = backend
        self.handle = handle
        self.avatar = avatar
        self.home = home
        self.tokenEndpoint = tokenEndpoint
        self.clientID = clientID
        self.details = details
        self.intents = intents
        self.visibility = visibility
        self.limits = limits
        self.needsReauth = needsReauth
        self.refreshed = refreshed
    }

    /// The server's host, for words like "Can't Reach tiny.example".
    public var host: String {
        home?.host ?? handle.split(separator: "@").last.map(String.init) ?? handle
    }

    /// A link a server publishes for opening a post or profile on it: a template with one placeholder.
    public struct Intent: Sendable, Codable, Hashable {
        public var rel: String
        public var template: String
        public init(rel: String, template: String) {
            self.rel = rel
            self.template = template
        }
    }

    /// What a server limits in a post. Only what the server states is set.
    public struct Limits: Sendable, Codable, Hashable {
        public var characters: Int?
        public var urlLength: Int?
        public var images: Int?
        public var imageBytes: Int?
        public var mimeTypes: [String]?
        public init(
            characters: Int? = nil,
            urlLength: Int? = nil,
            images: Int? = nil,
            imageBytes: Int? = nil,
            mimeTypes: [String]? = nil
        ) {
            self.characters = characters
            self.urlLength = urlLength
            self.images = images
            self.imageBytes = imageBytes
            self.mimeTypes = mimeTypes
        }
    }
}

/// The secrets of an account: kept in the Keychain, never synced.
public struct Credentials: Sendable, Codable, Hashable {
    /// The access token.
    public var token: String
    /// The refresh token, when the server issues one.
    public var refreshToken: String?
    /// When the access token expires, or `nil` for one that never does (the usual Mastodon kind).
    public var expires: Date?

    public init(token: String, refreshToken: String? = nil, expires: Date? = nil) {
        self.token = token
        self.refreshToken = refreshToken
        self.expires = expires
    }

    /// True when the token is gone or about to be (within `margin` seconds).
    public func isExpiring(now: Date = Date(), margin: TimeInterval = 60) -> Bool {
        guard let expires else { return false }
        return expires <= now.addingTimeInterval(margin)
    }
}

/// An OAuth app registered on a server (Mastodon-style servers register one per server).
public struct ClientRegistration: Sendable, Codable, Hashable {
    public var clientID: String
    public var clientSecret: String
    public var redirectURI: String
    public var scope: String

    public init(clientID: String, clientSecret: String, redirectURI: String, scope: String) {
        self.clientID = clientID
        self.clientSecret = clientSecret
        self.redirectURI = redirectURI
        self.scope = scope
    }
}

/// What marks an account's profile details as up to date.
public struct RefreshStamp: Sendable, Codable, Hashable {
    public var at: Date
    public var version: Int
    public init(at: Date, version: Int) {
        self.at = at
        self.version = version
    }
}
