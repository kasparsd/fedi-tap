import Foundation

/// What discovery read about a server a person named at sign-in, for a backend to recognise its own.
public struct ServerFound: Sendable {
    /// The account's own document (an actor), when one was read. `nil` for a server named alone.
    public var document: JSON?
    /// The account's identifier address (or the server's front page when named alone).
    public var id: URL
    /// The profile address typed or found.
    public var profile: URL
    /// The address a handle was looked up at, when it was.
    public var lookup: URL?
    /// True when only a server was named, so there is no account yet.
    public var serverOnly: Bool

    public init(document: JSON? = nil, id: URL, profile: URL? = nil, lookup: URL? = nil, serverOnly: Bool = false) {
        self.document = document
        self.id = id
        self.profile = profile ?? id
        self.lookup = lookup
        self.serverOnly = serverOnly
    }
}

/// What a backend learns about an account when it is refreshed quietly. Each member is `nil` when that read
/// failed, so the saved value stays.
public struct ProfileRefresh: Sendable {
    /// The photo now: `.some(nil)` means the account has none, `nil` means it couldn't be read.
    public var avatar: URL??
    /// The links the server publishes: `.some([:])` means none, `nil` means it couldn't be asked.
    public var intents: [String: Account.Intent]?
    /// What a new post starts as, and what the server limits.
    public var preferences: Preferences?
    /// True when every read this backend does succeeded.
    public var complete: Bool

    public struct Preferences: Sendable {
        public var visibility: Visibility?
        public var limits: Account.Limits?
        public init(visibility: Visibility? = nil, limits: Account.Limits? = nil) {
            self.visibility = visibility
            self.limits = limits
        }
    }

    public init(
        avatar: URL?? = nil,
        intents: [String: Account.Intent]? = nil,
        preferences: Preferences? = nil,
        complete: Bool = false
    ) {
        self.avatar = avatar
        self.intents = intents
        self.preferences = preferences
        self.complete = complete
    }
}

/// One integration: everything FediTap knows about one kind of server lives in its own folder under
/// `Backends/` and is registered once, in order, in `Backends.standard`. Nothing outside those folders
/// names a protocol.
///
/// This mirrors `src/lib/backend.js`. The members that need an account take an `AccountSession`; the ones
/// that read for a link nobody is signed in to (`claims`, `preview`, `discover`) take none.
public protocol Backend: Sendable {
    /// The identifier an `Account` carries in `backend`.
    var type: String { get }

    // MARK: What the account can do

    /// What this account's server offers. The interface reads only this.
    func capabilities(for account: Account) -> Capabilities

    /// True when the saved account's addresses are sound.
    func valid(_ account: Account) -> Bool

    /// The text a reply or post is counted as: what the server will see, with any mention added for delivery.
    func composeText(_ text: String, reply: Target?, visibility: Visibility?) -> String

    // MARK: With an account

    /// Opens a post or profile through the account's own server.
    func resolve(_ link: URL, session: AccountSession) async throws -> Target

    /// One page of the author's own posts, as text. `cursor` is an earlier page's `next`.
    func outbox(of target: Target, cursor: String?, session: AccountSession) async throws -> OutboxPage

    /// Likes, reposts, bookmarks or follows. A reply or a new post goes through `compose`.
    func act(_ action: Action, on target: Target, session: AccountSession) async throws -> ActionResult

    /// Undoes what `act` returned.
    func undo(_ result: ActionResult, session: AccountSession) async throws

    /// Sends a reply or a new post. The result says nothing can be undone.
    func compose(_ draft: Draft, session: AccountSession) async throws -> ActionResult

    /// Gets new credentials for an account whose token is about to expire or was refused.
    func renew(account: Account, credentials: Credentials, client: ClientRegistration?) async throws -> Credentials

    /// Reads the photo, links and settings a server may change, as the account's token allows.
    func refresh(session: AccountSession) async -> ProfileRefresh

    // MARK: Signed out

    /// True when a shared link belongs to this backend by its address alone. Order decides ties.
    func claims(_ link: URL) -> Bool

    /// Reads a claimed link with no account, for the preview before sign-in.
    func preview(_ link: URL) async throws -> Target

    /// Reads a page nobody claimed by address, for what it says about itself. `nil` when it says nothing.
    func discover(_ link: URL) async throws -> Target?

    /// The address a link names itself by, when it can say (some sites answer under another host).
    func canonicalLink(of link: URL) async -> URL?

    // MARK: Sign-in

    /// True when the server named at sign-in speaks this backend's API.
    func detects(_ found: ServerFound) async -> Bool

    /// Finds what the authorization request needs from this server.
    func prepare(_ found: ServerFound) async throws -> PreparedSignIn

    /// Finishes sign-in: exchanges the code and returns the account to save.
    func complete(_ completion: SignInCompletion) async throws -> SignedIn
}

extension Backend {
    public func composeText(_ text: String, reply: Target?, visibility: Visibility?) -> String {
        text.trimmed
    }

    public func claims(_ link: URL) -> Bool { false }

    public func preview(_ link: URL) async throws -> Target {
        throw Problem.linkNotFound(link.absoluteString, detail: "This integration reads no link without an account.")
    }

    public func discover(_ link: URL) async throws -> Target? { nil }

    public func canonicalLink(of link: URL) async -> URL? { nil }

    public func detects(_ found: ServerFound) async -> Bool { false }

    public func refresh(session: AccountSession) async -> ProfileRefresh { ProfileRefresh() }

    public func outbox(of target: Target, cursor: String?, session: AccountSession) async throws -> OutboxPage {
        throw Problem(title: "Couldn’t load the posts", message: "This server doesn’t list posts.")
    }
}
