import Foundation

/// The access token, refresh token and expiry from a token response, or `nil` when it isn't renewable.
public func renewableCredentials(
    _ result: JSON?,
    previousRefreshToken: String? = nil,
    now: Date = Date()
) -> Credentials? {
    guard let token = result?["access_token"].string, !token.isEmpty,
        let refresh = result?["refresh_token"].string ?? previousRefreshToken, !refresh.isEmpty,
        let expiresIn = expiresIn(result?["expires_in"]), expiresIn > 0
    else { return nil }
    return Credentials(
        token: token,
        refreshToken: refresh,
        expires: Date(timeIntervalSince1970: (now.timeIntervalSince1970 + expiresIn).rounded(.down))
    )
}

/// The access token from a token response, with a refresh token and expiry when it came with them.
/// Mastodon-compatible servers usually issue a token that never expires.
public func accessCredentials(
    _ result: JSON?,
    previousRefreshToken: String? = nil,
    now: Date = Date()
) -> Credentials? {
    if let renewable = renewableCredentials(result, previousRefreshToken: previousRefreshToken, now: now) {
        return renewable
    }
    guard let token = result?["access_token"].string, !token.isEmpty else { return nil }
    return Credentials(token: token)
}

private func expiresIn(_ value: JSON?) -> TimeInterval? {
    // A number, or the number a server wrote as text; anything else isn't an expiry.
    if let number = value?.double { return number.isFinite ? number : nil }
    if let text = value?.string, let number = Double(text), number.isFinite { return number }
    return nil
}

/// Requests tokens from an OAuth token endpoint over `HTTPClient`.
public struct TokenClient: Sendable {
    private let http: any HTTPClient

    public init(http: any HTTPClient) {
        self.http = http
    }

    /// POSTs form fields to a token (or registration) address. Never redirected and never cancelled by the
    /// person: a request that reached the server may have gone through.
    public func request(_ endpoint: URL, _ fields: [(String, String)]) async throws -> (response: HTTPResponse, result: JSON?) {
        let response: HTTPResponse
        do {
            response = try await http.sendChecked(
                .form(endpoint, fields: fields, headers: ["Accept": "application/json"])
            )
        } catch HTTPError.redirected {
            throw Problem(
                title: "Connection was redirected",
                message: "The token address redirected the request, which isn’t allowed.",
                steps: "Ask the server administrator to check the advertised token URL.",
                detail: "The token endpoint answered with a redirect."
            )
        } catch let error as HTTPError {
            throw Problem.networkProblem(error)
        }
        return (response, response.json())
    }

    /// Exchanges an authorization code. `missing` is the problem to report when the token address answers 404.
    public func exchange(
        _ endpoint: URL,
        _ fields: [(String, String)],
        missing: Problem? = nil
    ) async throws -> JSON {
        let (response, result) = try await request(endpoint, [("grant_type", "authorization_code")] + fields)
        if let error = result?["error"].string {
            throw Problem.oauth(error, description: result?["error_description"].string)
        }
        if response.status == 404, let missing { throw missing }
        guard response.isOK, let result else {
            throw Problem(
                title: "Connection failed",
                message: "Your server couldn’t finish it.",
                steps: "Try again in a moment.",
                detail: "HTTP \(response.status)"
            )
        }
        return result
    }

    /// Renews an expiring token with the refresh token. Throws `Problem.sessionEnded` when the server no
    /// longer honours the session (or sent nothing renewable), so only signing in again can help.
    public func renew(
        account: Account,
        credentials: Credentials,
        client: ClientRegistration?,
        now: Date = Date()
    ) async throws -> Credentials {
        guard let refreshToken = credentials.refreshToken, let endpoint = account.tokenEndpoint else {
            // A token without a refresh token (the usual Mastodon kind) can only be replaced by signing in.
            throw Problem.sessionEnded(handle: account.handle)
        }
        var fields = [("grant_type", "refresh_token"), ("refresh_token", refreshToken)]
        if let clientID = account.clientID { fields.append(("client_id", clientID)) }
        if let secret = client?.clientSecret, !secret.isEmpty { fields.append(("client_secret", secret)) }
        let (response, result) = try await request(endpoint, fields)
        if result?["error"].string == "invalid_grant" || response.status == 401 {
            throw Problem.sessionEnded(handle: account.handle)
        }
        guard response.isOK else {
            throw Problem(
                title: "Couldn’t renew your connection",
                message: "Your server didn’t renew the session.",
                steps: "Try again in a moment.",
                detail: "HTTP \(response.status)"
            )
        }
        guard let renewed = renewableCredentials(result, previousRefreshToken: refreshToken, now: now) else {
            throw Problem.sessionEnded(handle: account.handle)
        }
        return renewed
    }
}
