import Foundation

/// The one place that lists the backends, in the order they are asked.
///
/// Order matters twice (see `BackendRegistry`): the atproto backend claims by address, so it is first of
/// the backends that claim, and ActivityPub claims any HTTPS link, so it is the catch-all after it. A site
/// with both an ActivityPub API and a Mastodon API is ActivityPub, so ActivityPub is detected first.
/// Adding a network is adding a folder under `Backends/` and a line here.
public enum Backends {
    /// The registry of every backend this version supports.
    /// - Parameters:
    ///   - http: The network.
    ///   - secrets: Where servers' registered apps are kept.
    ///   - configuration: How the app identifies itself to servers at sign-in.
    public static func standard(
        http: any HTTPClient,
        secrets: any SecretStore,
        configuration: SignInConfiguration = .placeholder
    ) -> BackendRegistry {
        BackendRegistry([
            ATProtoBackend(http: http),
            ActivityPubBackend(http: http, configuration: configuration),
            MastodonBackend(http: http, configuration: configuration, clients: secrets),
        ])
    }
}
