import Foundation

/// The Mastodon API backend (Mastodon, GoToSocial, Pleroma, Akkoma and similar).
///
/// An account's `home` is the server that holds its API. Tokens usually never expire.
public struct MastodonBackend: Backend {
    /// The `Account.backend` value of its accounts.
    public static let identifier = "mastodon"

    public var type: String { Self.identifier }

    let http: any HTTPClient
    let configuration: SignInConfiguration
    let clients: any SecretStore
    let api: MastodonAPI
    let discovery: FediverseDiscovery
    /// Waits between polls for an image the server is processing; tests make it instant.
    let pause: @Sendable (TimeInterval) async throws -> Void

    /// - Parameters:
    ///   - http: The network.
    ///   - configuration: How the app identifies itself to servers at sign-in.
    ///   - clients: Where the apps registered on servers are kept (they carry a secret).
    ///   - pause: How to wait; the default sleeps.
    public init(
        http: any HTTPClient,
        configuration: SignInConfiguration,
        clients: any SecretStore,
        pause: @escaping @Sendable (TimeInterval) async throws -> Void = { seconds in
            try await Task.sleep(for: .seconds(seconds))
        }
    ) {
        self.http = http
        self.configuration = configuration
        self.clients = clients
        self.api = MastodonAPI(http: http)
        self.discovery = FediverseDiscovery(http: http)
        self.pause = pause
    }

    public func capabilities(for account: Account) -> Capabilities {
        let limits = account.limits
        return Capabilities(
            actions: [.like, .repost, .bookmark, .reply, .follow],
            visibilities: Visibility.allCases,
            maxImages: limits?.images ?? 4,
            imageTypes: limits?.mimeTypes,
            maxImageBytes: limits?.imageBytes,
            characterLimit: limits?.characters,
            counting: .mastodon(urlLength: limits?.urlLength ?? 23),
            languages: composerLanguages
        )
    }

    /// True when the saved account's API and token addresses are on its own origin.
    public func valid(_ account: Account) -> Bool {
        guard let home = account.home?.origin, let origin = httpsURL(account.id)?.origin else { return false }
        return home == origin && homeEndpoint(account.tokenEndpoint?.absoluteString, origin: origin) != nil
    }

    public func renew(account: Account, credentials: Credentials, client: ClientRegistration?) async throws -> Credentials {
        try await TokenClient(http: http).renew(account: account, credentials: credentials, client: client)
    }

    public func detects(_ found: ServerFound) async -> Bool {
        await probe(origin: found.id.origin)
    }
}
