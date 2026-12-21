import Foundation

/// A `multipart/form-data` body, for uploading an image.
struct Multipart: Sendable {
    let boundary = "FediTap-\(randomString())"
    private var body = Data()

    var contentType: String { "multipart/form-data; boundary=\(boundary)" }

    mutating func field(_ name: String, _ value: String) {
        body.append(Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"\(name)\"\r\n\r\n\(value)\r\n".utf8))
    }

    mutating func file(_ name: String, filename: String, mimeType: String, data: Data) {
        let safe = filename.replacingOccurrences(of: "\"", with: "_").replacingOccurrences(of: "\r", with: "_")
            .replacingOccurrences(of: "\n", with: "_")
        body.append(Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"\(name)\"; filename=\"\(safe)\"\r\nContent-Type: \(mimeType)\r\n\r\n".utf8))
        body.append(data)
        body.append(Data("\r\n".utf8))
    }

    var data: Data { body + Data("--\(boundary)--\r\n".utf8) }
}

/// Calls to an account's Mastodon-compatible API with its bearer token.
struct MastodonAPI: Sendable {
    let http: any HTTPClient

    struct Options: Sendable {
        var method = "GET"
        var form: [(String, String)]?
        var multipart: Multipart?
        var headers: [String: String] = [:]
        var timeout: TimeInterval = 20
        /// A file that didn't arrive creates nothing, so only the post itself may have gone through.
        var uploading = false
    }

    private func send(_ session: AccountSession, _ path: String, _ options: Options) async throws -> HTTPResponse {
        let account = session.account
        guard let api = account.home?.origin, let url = URL(string: api + path) else {
            throw Problem(title: "Account not usable", message: "The account has no server address.")
        }
        var headers = options.headers
        headers["Authorization"] = "Bearer \(await session.token)"
        headers["Accept"] = "application/json"
        var body: Data?
        if let multipart = options.multipart {
            headers["Content-Type"] = multipart.contentType
            body = multipart.data
        } else if let form = options.form {
            headers["Content-Type"] = formContentType
            body = formEncode(form)
        }
        do {
            return try await http.sendChecked(
                HTTPRequest(
                    url: url,
                    method: options.method,
                    headers: headers,
                    body: body,
                    timeout: options.timeout,
                    followsRedirects: false
                )
            )
        } catch let error as HTTPError {
            throw Problem.networkProblem(error, sent: options.method != "GET" && !options.uploading)
        }
    }

    /// Calls the account's server with its bearer token. A 401 renews the token once and tries again; a
    /// second 401 means the server refuses this sign-in.
    func call(_ session: AccountSession, _ path: String, _ options: Options = Options()) async throws -> HTTPResponse {
        var response = try await send(session, path, options)
        if response.status == 401 {
            try await session.renew()
            response = try await send(session, path, options)
        }
        if response.status == 401 { throw Problem.refused() }
        return response
    }

    /// POSTs and returns the response, or throws the server's reason when it wasn't a success.
    @discardableResult
    func post(_ session: AccountSession, _ path: String, _ options: Options = Options()) async throws -> HTTPResponse {
        var options = options
        options.method = "POST"
        let response = try await call(session, path, options)
        guard response.isOK else { throw rejected(response) }
        return response
    }

    /// A problem for a response that wasn't a success, with the server's own reason when it gave one.
    func rejected(_ response: HTTPResponse) -> Problem {
        let reason = response.json(limit: 20_000)?["error"].string
        return Problem.rejected(status: response.status, reason: reason)
    }
}
