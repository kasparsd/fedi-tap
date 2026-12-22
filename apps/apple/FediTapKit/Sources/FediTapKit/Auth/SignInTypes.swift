import Foundation

/// The addresses sign-in goes through, read from a server and kept for the callback.
public struct SignInEndpoints: Sendable, Codable, Hashable {
    /// The authorization page.
    public var authorize: URL
    /// The token address.
    public var token: URL
    /// The issuer the callback must name when `requireIssuer` is set (or when it names one).
    public var issuer: String
    public var requireIssuer: Bool
    /// The profile address typed or found.
    public var profile: URL
    /// The account's identifier address (the server's front page when named alone).
    public var subject: URL
    /// True when only a server was named.
    public var serverOnly: Bool
    /// What only the backend needs at the end (a registered client ID, the granted scope, a lookup address).
    public var extras: [String: String]

    public init(
        authorize: URL,
        token: URL,
        issuer: String,
        requireIssuer: Bool = false,
        profile: URL,
        subject: URL,
        serverOnly: Bool = false,
        extras: [String: String] = [:]
    ) {
        self.authorize = authorize
        self.token = token
        self.issuer = issuer
        self.requireIssuer = requireIssuer
        self.profile = profile
        self.subject = subject
        self.serverOnly = serverOnly
        self.extras = extras
    }
}

/// The client part of an authorization request.
public struct AuthorizationClient: Sendable, Codable, Hashable {
    public var clientID: String
    public var redirectURI: String
    public var scope: String

    public init(clientID: String, redirectURI: String, scope: String) {
        self.clientID = clientID
        self.redirectURI = redirectURI
        self.scope = scope
    }
}

/// What `Backend.prepare` hands to the authorization request.
public struct PreparedSignIn: Sendable, Hashable {
    public var endpoints: SignInEndpoints
    public var client: AuthorizationClient

    public init(endpoints: SignInEndpoints, client: AuthorizationClient) {
        self.endpoints = endpoints
        self.client = client
    }
}

/// What `Backend.complete` needs once the callback has been checked.
public struct SignInCompletion: Sendable {
    public var endpoints: SignInEndpoints
    /// The account's own origin: every address must live on it.
    public var origin: String
    public var profile: URL
    public var tokenEndpoint: URL
    public var code: String
    public var codeVerifier: String
    /// For signing in again: the account that must come back. `nil` when adding one.
    public var expectedAccount: String?

    public init(
        endpoints: SignInEndpoints,
        origin: String,
        profile: URL,
        tokenEndpoint: URL,
        code: String,
        codeVerifier: String,
        expectedAccount: String? = nil
    ) {
        self.endpoints = endpoints
        self.origin = origin
        self.profile = profile
        self.tokenEndpoint = tokenEndpoint
        self.code = code
        self.codeVerifier = codeVerifier
        self.expectedAccount = expectedAccount
    }
}

/// The result of signing in: the account for the list, its secrets, and the registered app if the server made one.
public struct SignedIn: Sendable {
    public var account: Account
    public var credentials: Credentials
    public var client: ClientRegistration?

    public init(account: Account, credentials: Credentials, client: ClientRegistration? = nil) {
        self.account = account
        self.credentials = credentials
        self.client = client
    }
}

/// How the app identifies itself to servers: the OAuth client and where the system returns to.
public struct SignInConfiguration: Sendable, Hashable {
    /// The client ID. For servers that take a client metadata document it is that document's address.
    public var clientID: String
    /// The address the authorization page returns to (a custom scheme the app handles).
    public var redirectURI: String
    /// The name shown on a server's approval page.
    public var clientName: String
    /// The app's website, given when registering.
    public var website: String

    public init(clientID: String, redirectURI: String, clientName: String = "FediTap", website: String) {
        self.clientID = clientID
        self.redirectURI = redirectURI
        self.clientName = clientName
        self.website = website
    }

    /// Placeholders for tests and previews. The real values wait on the decision about the app's own domain.
    public static let placeholder = SignInConfiguration(
        clientID: "https://feditap.example/native-client.json",
        redirectURI: "app.feditap:/callback",
        website: "https://feditap.example/"
    )
}
