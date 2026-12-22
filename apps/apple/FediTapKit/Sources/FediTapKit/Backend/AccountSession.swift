import Foundation

/// An account at work: the account, its current token and a way to renew the token after a 401.
///
/// `AccountStore.withAccount` makes one with a fresh token. Backends read the token through it and call
/// `renew()` once when the server refuses it.
public actor AccountSession {
    /// The account acting.
    public nonisolated let account: Account
    private var credentials: Credentials
    private let renewal: @Sendable () async throws -> Credentials

    /// - Parameters:
    ///   - renewal: Gets new credentials, or throws `Problem.sessionEnded` when only signing in again can.
    public init(
        account: Account,
        credentials: Credentials,
        renewal: @escaping @Sendable () async throws -> Credentials = { throw Problem.refused() }
    ) {
        self.account = account
        self.credentials = credentials
        self.renewal = renewal
    }

    /// The access token to send now.
    public var token: String { credentials.token }

    /// Renews the token. Later calls to `token` return the new one.
    public func renew() async throws {
        credentials = try await renewal()
    }
}
