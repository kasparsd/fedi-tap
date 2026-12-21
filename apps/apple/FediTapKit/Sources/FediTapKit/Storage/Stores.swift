import Foundation

/// Where secrets live: the Keychain in the app (`kSecAttrAccessibleAfterFirstUnlock`, an access group
/// shared with the extensions), never synced, because refresh tokens rotate and two devices would
/// invalidate each other.
public protocol SecretStore: Sendable {
    /// The credentials of an account (`Account.id`), or `nil` when there are none on this device.
    func credentials(for accountID: String) async throws -> Credentials?
    func setCredentials(_ credentials: Credentials, for accountID: String) async throws
    func removeCredentials(for accountID: String) async throws

    /// The app registered on a server, by its origin.
    func client(for origin: String) async throws -> ClientRegistration?
    func setClient(_ client: ClientRegistration, for origin: String) async throws
    func removeClient(for origin: String) async throws
}

/// Where the list of accounts lives: `NSUbiquitousKeyValueStore` in the app, so a new device shows every
/// account with one-tap Connect. Nothing secret is in it.
public protocol AccountListStore: Sendable {
    func load() async throws -> AccountList
    func save(_ list: AccountList) async throws
}

/// Where posts wait to be finished: the app's own storage, shared with the extensions.
public protocol OutboxStore: Sendable {
    func all() async throws -> [PendingPost]
    func save(_ post: PendingPost) async throws
    func remove(id: PendingPost.ID) async throws
}

/// A `SecretStore` in memory, for tests and previews. Nothing survives the process.
public actor InMemorySecretStore: SecretStore {
    private var credentialsByAccount: [String: Credentials] = [:]
    private var clientsByOrigin: [String: ClientRegistration] = [:]

    public init() {}

    public func credentials(for accountID: String) -> Credentials? { credentialsByAccount[accountID] }
    public func setCredentials(_ credentials: Credentials, for accountID: String) {
        credentialsByAccount[accountID] = credentials
    }
    public func removeCredentials(for accountID: String) { credentialsByAccount[accountID] = nil }
    public func client(for origin: String) -> ClientRegistration? { clientsByOrigin[origin] }
    public func setClient(_ client: ClientRegistration, for origin: String) { clientsByOrigin[origin] = client }
    public func removeClient(for origin: String) { clientsByOrigin[origin] = nil }
}

/// An `AccountListStore` in memory.
public actor InMemoryAccountListStore: AccountListStore {
    private var list: AccountList

    public init(_ list: AccountList = AccountList()) { self.list = list }

    public func load() -> AccountList { list }
    public func save(_ list: AccountList) { self.list = list }
}

/// An `OutboxStore` in memory.
public actor InMemoryOutboxStore: OutboxStore {
    private var posts: [PendingPost] = []

    public init() {}

    public func all() -> [PendingPost] { posts.sorted { $0.created < $1.created } }
    public func save(_ post: PendingPost) {
        if let index = posts.firstIndex(where: { $0.id == post.id }) {
            posts[index] = post
        } else {
            posts.append(post)
        }
    }
    public func remove(id: PendingPost.ID) { posts.removeAll { $0.id == id } }
}
