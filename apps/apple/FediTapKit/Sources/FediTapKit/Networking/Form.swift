import Foundation

/// Form fields as `application/x-www-form-urlencoded` (spaces as `+`, everything but unreserved characters escaped).
func formEncode(_ fields: [(String, String)]) -> Data {
    let allowed = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~ ")
    func escape(_ text: String) -> String {
        (text.addingPercentEncoding(withAllowedCharacters: allowed) ?? text)
            .replacingOccurrences(of: " ", with: "+")
    }
    return Data(fields.map { "\(escape($0.0))=\(escape($0.1))" }.joined(separator: "&").utf8)
}

let formContentType = "application/x-www-form-urlencoded;charset=UTF-8"

extension HTTPRequest {
    /// A POST of form fields.
    static func form(
        _ url: URL,
        fields: [(String, String)],
        headers: [String: String] = [:],
        timeout: TimeInterval = 20,
        followsRedirects: Bool = false
    ) -> HTTPRequest {
        var headers = headers
        headers["Content-Type"] = formContentType
        return HTTPRequest(
            url: url,
            method: "POST",
            headers: headers,
            body: formEncode(fields),
            timeout: timeout,
            followsRedirects: followsRedirects
        )
    }
}

extension HTTPClient {
    /// GETs JSON from a server that must answer on the same origin, even after redirects.
    func getJSON(
        _ url: URL,
        accept: String = "application/json",
        timeout: TimeInterval = 20
    ) async throws -> JSON {
        let response: HTTPResponse
        do {
            response = try await sendChecked(HTTPRequest(url: url, headers: ["Accept": accept], timeout: timeout))
        } catch let error as HTTPError {
            throw Problem.networkProblem(error)
        }
        guard response.isOK else { throw Problem.status(response.status) }
        guard httpsURL(response.url)?.origin == url.origin else {
            throw Problem.discoveryRedirected()
        }
        guard response.body.count <= maxResponseBytes else { throw Problem.tooLarge() }
        guard let json = JSON.parse(response.body) else {
            throw Problem(title: "Not JSON", message: "The answer is not JSON.")
        }
        return json
    }
}

extension Problem {
    /// A non-success status read as a problem, whose `detail` is `HTTP 404`.
    static func status(_ code: Int) -> Problem {
        Problem(title: "Couldn’t read the answer", message: "HTTP \(code)", detail: "HTTP \(code)")
    }

    static func discoveryRedirected() -> Problem {
        Problem(title: "Connection was redirected", message: "Discovery redirected to a different server.")
    }
}
