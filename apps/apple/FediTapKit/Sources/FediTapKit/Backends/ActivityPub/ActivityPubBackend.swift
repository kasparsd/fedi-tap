import Foundation

/// The ActivityPub client-to-server backend (WordPress and other servers with the ActivityPub API).
///
/// Reads go through the account's proxy, writes through its outbox. There are no bookmarks (private, never
/// federated) and no media upload in this API.
public struct ActivityPubBackend: Backend {
    /// The `Account.backend` value of its accounts.
    public static let identifier = "activitypub"

    public var type: String { Self.identifier }

    let http: any HTTPClient
    let configuration: SignInConfiguration
    let client: ActivityPubClient
    let discovery: FediverseDiscovery

    /// - Parameters:
    ///   - http: The network.
    ///   - configuration: How the app identifies itself to servers at sign-in.
    public init(http: any HTTPClient, configuration: SignInConfiguration) {
        self.http = http
        self.configuration = configuration
        self.client = ActivityPubClient(http: http)
        self.discovery = FediverseDiscovery(http: http)
    }

    public func capabilities(for account: Account) -> Capabilities {
        Capabilities(
            actions: [.like, .repost, .reply, .follow],
            // A post to followers needs the followers' address, which the actor gives.
            visibilities: account.details["followers"] == nil ? [.public] : [.public, .unlisted, .private],
            maxImages: 0,
            characterLimit: account.limits?.characters,
            counting: .mastodon(urlLength: account.limits?.urlLength ?? 23),
            languages: composerLanguages
        )
    }

    /// True when the saved account's addresses are all on its own origin.
    public func valid(_ account: Account) -> Bool {
        guard let origin = httpsURL(account.id)?.origin else { return false }
        let addresses = [account.tokenEndpoint?.absoluteString, account.details["proxy"], account.details["outbox"]]
        return addresses.allSatisfy { homeEndpoint($0, origin: origin) != nil }
    }

    public func resolve(_ link: URL, session: AccountSession) async throws -> Target {
        try await ObjectReader { id in try await client.proxy(id, session: session) }.open(link.absoluteString)
    }

    public func outbox(of target: Target, cursor: String?, session: AccountSession) async throws -> OutboxPage {
        try await listOutbox(of: target, cursor: cursor, session: session)
    }

    public func act(_ action: Action, on target: Target, session: AccountSession) async throws -> ActionResult {
        let activity = try Activities.make(action, target: target, account: session.account)
        let id = try await client.send(activity, session: session)
        var details: [String: JSON] = ["id": id.map(JSON.string) ?? .null, "to": activity["to"]]
        if !activity["cc"].isNull { details["cc"] = activity["cc"] }
        return ActionResult(action: action, undoable: id != nil, details: .object(details))
    }

    public func undo(_ result: ActionResult, session: AccountSession) async throws {
        guard let id = result.details["id"].string else {
            throw Problem(title: "Can’t Undo", message: "This can’t be undone.")
        }
        var undo: [String: JSON] = [
            "@context": .string(Fediverse.activityStreams), "type": "Undo", "object": .string(id),
            "to": result.details["to"],
        ]
        if !result.details["cc"].isNull { undo["cc"] = result.details["cc"] }
        _ = try await client.send(.object(undo), session: session)
    }

    public func compose(_ draft: Draft, session: AccountSession) async throws -> ActionResult {
        let activity = try Activities.note(draft, account: session.account)
        _ = try await client.send(activity, session: session)
        return ActionResult(action: draft.reply == nil ? .post : .reply, undoable: false)
    }

    public func renew(account: Account, credentials: Credentials, client registration: ClientRegistration?) async throws -> Credentials {
        try await TokenClient(http: http).renew(account: account, credentials: credentials, client: registration)
    }

    public func refresh(session: AccountSession) async -> ProfileRefresh {
        let account = session.account
        let origin = httpsURL(account.id)?.origin
        let photo = try? await profilePhoto(of: account)
        let intents = origin == nil ? nil : await Intents.find(handle: account.handle, origin: origin ?? "", http: http)
        return ProfileRefresh(
            avatar: photo,
            intents: intents,
            preferences: nil,
            complete: photo != nil && intents != nil
        )
    }

    // MARK: Without an account

    /// Any HTTPS link: ActivityPub is the catch-all, so it is registered after the backends that claim by address.
    public func claims(_ link: URL) -> Bool { httpsURL(link) != nil }

    public func preview(_ link: URL) async throws -> Target {
        try await previewLinked(link)
    }

    public func canonicalLink(of link: URL) async -> URL? {
        guard let target = try? await previewTarget(link) else { return nil }
        return URL(string: target.id)
    }

    public func detects(_ found: ServerFound) async -> Bool {
        if hasClientApi(found.document) { return true }
        guard found.serverOnly else { return false }
        return await discovery.advertisesClientMetadata(origin: found.id.origin)
    }
}
