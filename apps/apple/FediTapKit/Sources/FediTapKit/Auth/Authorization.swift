import Foundation

/// An authorization request: the page to send the person to, and what must come back with the callback.
public struct AuthorizationRequest: Sendable, Hashable {
    /// The server's authorization page with every parameter.
    public let url: URL
    /// The `state` the callback must return.
    public let state: String
    /// The PKCE code verifier to send when exchanging the code. Keep it only on this device.
    public let codeVerifier: String

    /// Builds the authorize URL with PKCE (method S256). `state` and `codeVerifier` are random unless a test gives them.
    public static func make(
        endpoints: SignInEndpoints,
        client: AuthorizationClient,
        state: String = randomString(),
        codeVerifier: String = randomString()
    ) -> AuthorizationRequest? {
        guard var components = URLComponents(url: endpoints.authorize, resolvingAgainstBaseURL: false) else {
            return nil
        }
        let parameters: [(String, String)] = [
            ("client_id", client.clientID),
            ("redirect_uri", client.redirectURI),
            ("scope", client.scope),
            ("response_type", "code"),
            ("state", state),
            ("code_challenge", codeChallenge(for: codeVerifier)),
            ("code_challenge_method", "S256"),
        ]
        var items = (components.queryItems ?? []).filter { item in !parameters.contains { $0.0 == item.name } }
        items += parameters.map { URLQueryItem(name: $0.0, value: $0.1) }
        components.queryItems = items
        // `+` in a query value would read as a space, so escape it.
        components.percentEncodedQuery = components.percentEncodedQuery?
            .replacingOccurrences(of: "+", with: "%2B")
        guard let url = components.url else { return nil }
        return AuthorizationRequest(url: url, state: state, codeVerifier: codeVerifier)
    }
}

/// What a sign-in remembers between sending the person to the server and the callback.
public struct PendingSignIn: Sendable, Codable, Hashable {
    /// The backend that started it (`Backend.type`).
    public var backend: String
    public var state: String
    public var codeVerifier: String
    public var endpoints: SignInEndpoints
    /// The shared link to reopen afterwards.
    public var target: URL?
    /// What the person typed.
    public var account: String
    /// For signing in again: the account that must come back.
    public var reconnect: String?

    public init(
        backend: String,
        state: String,
        codeVerifier: String,
        endpoints: SignInEndpoints,
        target: URL? = nil,
        account: String = "",
        reconnect: String? = nil
    ) {
        self.backend = backend
        self.state = state
        self.codeVerifier = codeVerifier
        self.endpoints = endpoints
        self.target = target
        self.account = account
        self.reconnect = reconnect
    }

    /// Checks a callback address against what was started and returns what the backend needs to finish.
    ///
    /// The `state` must be the one sent, exactly once. An error from the server is reported as such. The code
    /// must come once, every address must live on the account's own origin, and an issuer, when the server
    /// names or requires one, must be the server's own.
    public func completion(from callback: URL) throws -> SignInCompletion {
        let items = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems ?? []
        func values(_ name: String) -> [String] { items.filter { $0.name == name }.map { $0.value ?? "" } }
        let states = values("state")
        guard !state.isEmpty, states.count == 1, states[0] == state else {
            throw Problem.signIn("This isn’t the sign-in you started.")
        }
        if let error = values("error").first {
            throw Problem.oauth(error, description: values("error_description").first)
        }
        let codes = values("code")
        let origin = httpsURL(endpoints.subject)?.origin
        guard let origin, codes.count == 1, !codes[0].isEmpty,
            endpoints.profile.origin == origin,
            let tokenEndpoint = homeEndpoint(endpoints.token.absoluteString, origin: origin),
            homeEndpoint(endpoints.authorize.absoluteString, origin: origin) != nil,
            !codeVerifier.isEmpty
        else {
            throw Problem.signIn("Your server returned an incomplete sign-in.")
        }
        let issuers = values("iss")
        if endpoints.requireIssuer || !issuers.isEmpty,
            issuers.count != 1 || issuers[0] != endpoints.issuer
        {
            throw Problem.signIn(
                "The response didn’t come from your server’s OAuth issuer.",
                detail: "iss: \(String(issuers.joined(separator: ", ").prefix(200)))"
            )
        }
        return SignInCompletion(
            endpoints: endpoints,
            origin: origin,
            profile: endpoints.profile,
            tokenEndpoint: tokenEndpoint,
            code: codes[0],
            codeVerifier: codeVerifier,
            expectedAccount: reconnect
        )
    }
}

/// Shows the server's authorization page and returns the callback address.
///
/// The app implements it with `ASWebAuthenticationSession`; the package has no implementation, so its
/// logic tests need no system UI.
public protocol AuthorizationPresenter: Sendable {
    /// Presents `url` and returns the address the page redirected to, which starts with `callbackScheme`.
    /// Throws `Problem.oauth("access_denied")`-like problems when the person cancels.
    func authenticate(url: URL, callbackScheme: String) async throws -> URL
}
