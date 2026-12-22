import Foundation

/// The accounts, their secrets and the posts waiting to be sent, together.
///
/// Ported from `accounts.js` and `store.js`: adding, removing and choosing accounts, running a task as
/// one account with a fresh token, and refreshing an account's photo and links quietly. It is an actor:
/// the list is shared mutable state, and renewing a token must happen once even when two tasks need it at
/// the same moment (the web app's lock across tabs).
public actor AccountStore {
    private let list: any AccountListStore
    private let secrets: any SecretStore
    private let outbox: any OutboxStore
    private let registry: BackendRegistry
    private let clock: @Sendable () -> Date
    private var renewals: [String: Task<Credentials, any Error>] = [:]

    public init(
        list: any AccountListStore,
        secrets: any SecretStore,
        outbox: any OutboxStore,
        registry: BackendRegistry,
        clock: @escaping @Sendable () -> Date = { Date() }
    ) {
        self.list = list
        self.secrets = secrets
        self.outbox = outbox
        self.registry = registry
        self.clock = clock
    }

    // MARK: The list

    /// The accounts and which one is current.
    public func accounts() async throws -> AccountList { try await list.load() }

    /// The account with this ID.
    public func account(_ id: String) async throws -> Account? { try await list.load().account(id) }

    /// Saves an account that just signed in (or signed in again), keeps its secrets and makes it current.
    /// Signing in again replaces the saved account and clears "needs sign-in".
    public func add(_ signedIn: SignedIn) async throws {
        var current = try await list.load()
        var account = signedIn.account
        account.needsReauth = false
        if let index = current.accounts.firstIndex(where: { $0.id == account.id }) {
            current.accounts[index] = account
        } else {
            current.accounts.append(account)
        }
        current.select(account.id)
        try await secrets.setCredentials(signedIn.credentials, for: account.id)
        if let client = signedIn.client, let origin = account.home?.origin {
            try await secrets.setClient(client, for: origin)
        }
        try await list.save(current)
    }

    /// Makes an account current.
    public func select(_ id: String) async throws {
        var current = try await list.load()
        guard current.account(id) != nil else { return }
        current.select(id)
        try await list.save(current)
    }

    /// Removes an account and its secrets, and the app registered on its server unless another account
    /// there still needs it.
    public func remove(_ id: String) async throws {
        var current = try await list.load()
        guard let removed = current.account(id) else { return }
        current.accounts.removeAll { $0.id == id }
        current.others.removeAll { $0 == id }
        if current.selectedID == id { current.selectedID = nil }
        try await secrets.removeCredentials(for: id)
        if let origin = removed.home?.origin,
            !current.accounts.contains(where: { $0.home?.origin == origin })
        {
            try await secrets.removeClient(for: origin)
        }
        try await list.save(current)
    }

    // MARK: Running as an account

    private func markSignedOut(_ id: String) async throws {
        var current = try await list.load()
        guard let index = current.accounts.firstIndex(where: { $0.id == id }) else { return }
        current.accounts[index].needsReauth = true
        try await secrets.removeCredentials(for: id)
        try await list.save(current)
    }

    /// Renews the token of an account once, however many tasks ask at the same time.
    ///
    /// The renewal is registered before anything is awaited. Reading the secrets first would leave a gap in
    /// which a second caller (an actor lets other calls in at every `await`) found nothing running and
    /// started its own renewal, and a refresh token that rotates would then fail for one of them. So the
    /// secrets are read inside the shared task.
    private func renewed(_ account: Account) async throws -> Credentials {
        if let running = renewals[account.id] { return try await running.value }
        let backend = registry.backend(for: account)
        let secrets = self.secrets
        let task = Task<Credentials, any Error> {
            guard let backend, let credentials = try await secrets.credentials(for: account.id) else {
                throw Problem.sessionEnded(handle: account.handle)
            }
            var client: ClientRegistration?
            if let origin = account.home?.origin { client = try await secrets.client(for: origin) }
            let fresh = try await backend.renew(account: account, credentials: credentials, client: client)
            try await secrets.setCredentials(fresh, for: account.id)
            return fresh
        }
        renewals[account.id] = task
        defer { renewals[account.id] = nil }
        do {
            return try await task.value
        } catch let problem as Problem where problem.sessionEnded {
            try await markSignedOut(account.id)
            throw problem
        }
    }

    /// Runs a task as one account with a fresh token. The task gets an `AccountSession`, whose `renew()` it
    /// calls once after a 401. The task runs outside the store: a slow server never holds up opening
    /// links or switching accounts.
    public func withAccount<T: Sendable>(
        _ id: String,
        task: @Sendable (AccountSession) async throws -> T
    ) async throws -> T {
        guard let account = try await list.load().account(id) else {
            throw Problem(title: "Account Removed", message: "That account was removed. Choose another.")
        }
        if account.needsReauth { throw Problem.sessionEnded(handle: account.handle) }
        guard let backend = registry.backend(for: account), backend.valid(account) else {
            try await markSignedOut(id)
            throw Problem.sessionEnded(handle: account.handle)
        }
        guard var credentials = try await secrets.credentials(for: id) else {
            try await markSignedOut(id)
            throw Problem.sessionEnded(handle: account.handle)
        }
        if credentials.isExpiring(now: clock()) { credentials = try await renewed(account) }
        let session = AccountSession(account: account, credentials: credentials) { [self] in
            try await renewed(account)
        }
        return try await task(session)
    }

    // MARK: Refreshing

    /// Reads one account's photo and links again and saves what its server answered. A failed read keeps
    /// the saved value and leaves the account stale. It never renews or drops a token. Returns true when
    /// what the interface shows changed.
    @discardableResult
    ///
    /// JS differs: `refresh.js` works out `httpsUrl(actorId).origin` and passes it to `valid`, so an ID with
    /// no HTTPS origin (a DID) could never be valid. Here the backend decides from the account alone
    /// (`valid(_:)`), and a DID account is judged by its own backend.
    public func refreshProfile(_ id: String) async throws -> Bool {
        guard let before = try await list.load().account(id), let backend = registry.backend(for: before),
            backend.valid(before), let credentials = try await secrets.credentials(for: id)
        else { return false }
        let started = clock()
        // Outside the store's own state: a slow server must not hold up opening links or switching.
        let session = AccountSession(account: before, credentials: credentials)
        let read = await backend.refresh(session: session)
        let gotAnything = read.avatar != nil || read.intents != nil
        guard gotAnything else { return false }

        var current = try await list.load()
        // Removed meanwhile, or signed in again, which read everything afresh.
        guard let index = current.accounts.firstIndex(where: { $0.id == id }) else { return false }
        var account = current.accounts[index]
        if let stamp = account.refreshed, stamp.at >= started { return false }
        let was = Shown(account)
        if let avatar = read.avatar { account.avatar = avatar }
        if let intents = read.intents { account.intents = intents.isEmpty ? nil : intents }
        if let preferences = read.preferences {
            account.visibility = preferences.visibility
            // What the server limits in a post: kept as saved when it states nothing this time.
            if let limits = preferences.limits { account.limits = limits }
        }
        if read.complete { account.refreshed = refreshStamp(now: clock()) }
        current.accounts[index] = account
        try await list.save(current)
        return Shown(account) != was
    }

    // MARK: Pending posts

    /// Posts waiting to be finished, oldest first.
    public func pendingPosts() async throws -> [PendingPost] { try await outbox.all() }

    /// Keeps a post to be finished later.
    public func keep(_ post: PendingPost) async throws { try await outbox.save(post) }

    /// Forgets a post that was sent or discarded.
    public func discard(_ id: PendingPost.ID) async throws { try await outbox.remove(id: id) }
}

/// What the interface shows or acts on that a refresh can change.
private struct Shown: Equatable {
    var avatar: URL?
    var intents: [String: Account.Intent]?
    var visibility: Visibility?
    var limits: Account.Limits?

    init(_ account: Account) {
        avatar = account.avatar
        intents = account.intents
        visibility = account.visibility
        limits = account.limits
    }
}
