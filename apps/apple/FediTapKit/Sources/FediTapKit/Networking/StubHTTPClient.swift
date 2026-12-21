import Foundation

/// A canned answer for `StubHTTPClient`.
public struct StubReply: Sendable {
    public var status: Int
    public var body: Data
    public var headers: [String: String]
    /// The address the answer claims to come from, when not the one asked.
    public var url: URL?
    /// A failure to get an answer, instead of any response.
    public var failure: HTTPError?

    public init(
        status: Int = 200,
        body: Data = Data(),
        headers: [String: String] = [:],
        url: URL? = nil,
        failure: HTTPError? = nil
    ) {
        self.status = status
        self.body = body
        self.headers = headers
        self.url = url
        self.failure = failure
    }

    /// A JSON answer.
    public static func json(_ value: JSON, status: Int = 200, headers: [String: String] = [:]) -> StubReply {
        var headers = headers
        headers["Content-Type"] = headers["Content-Type"] ?? "application/json"
        return StubReply(status: status, body: value.data(), headers: headers)
    }

    /// A text answer, `text/html` unless said otherwise.
    public static func text(
        _ text: String,
        status: Int = 200,
        type: String = "text/html",
        headers: [String: String] = [:]
    ) -> StubReply {
        var headers = headers
        headers["Content-Type"] = type
        return StubReply(status: status, body: Data(text.utf8), headers: headers)
    }

    /// An answer with only a status and an empty JSON body.
    public static func status(_ status: Int) -> StubReply { .json([:], status: status) }

    /// No answer at all.
    public static func failing(_ error: HTTPError) -> StubReply { StubReply(failure: error) }
}

/// A test double that serves canned responses and records every request.
///
/// Routes are `"METHOD https://host/path"` (the query is ignored), mapped to a reply or to a function of
/// the request. A route nobody wrote answers 404 with `{}`, as a server without that path does.
public actor StubHTTPClient: HTTPClient {
    public typealias Handler = @Sendable (HTTPRequest) async throws -> StubReply

    private var routes: [String: Handler]
    private var recorded: [HTTPRequest] = []

    public init(_ routes: [String: StubReply] = [:]) {
        self.routes = routes.mapValues { reply in { _ in reply } }
    }

    /// Adds or replaces a route that answers with a fixed reply.
    public func route(_ key: String, _ reply: StubReply) {
        routes[key] = { _ in reply }
    }

    /// Adds or replaces a route that decides by the request.
    public func route(_ key: String, handler: @escaping Handler) {
        routes[key] = handler
    }

    /// Every request sent, in order.
    public var calls: [HTTPRequest] { recorded }

    /// The requests sent to `path` (a path such as `/api/v1/statuses`).
    public func calls(to path: String) -> [HTTPRequest] {
        recorded.filter { $0.url.path == path }
    }

    public func send(_ request: HTTPRequest) async throws -> HTTPResponse {
        recorded.append(request)
        let key = "\(request.method) \(request.url.origin)\(request.url.path)"
        let reply = try await routes[key]?(request) ?? .status(404)
        if let failure = reply.failure { throw failure }
        return HTTPResponse(
            status: reply.status,
            headers: reply.headers,
            body: reply.body,
            url: reply.url ?? request.url
        )
    }
}
