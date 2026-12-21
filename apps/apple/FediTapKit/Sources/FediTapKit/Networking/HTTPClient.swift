import Foundation

/// A request, independent of any networking library.
public struct HTTPRequest: Sendable, Hashable {
    public var url: URL
    public var method: String
    public var headers: [String: String]
    public var body: Data?
    /// Seconds before the request gives up.
    public var timeout: TimeInterval
    /// False for requests that must not be redirected (writes, token requests).
    public var followsRedirects: Bool

    public init(
        url: URL,
        method: String = "GET",
        headers: [String: String] = [:],
        body: Data? = nil,
        timeout: TimeInterval = 20,
        followsRedirects: Bool = true
    ) {
        self.url = url
        self.method = method
        self.headers = headers
        self.body = body
        self.timeout = timeout
        self.followsRedirects = followsRedirects
    }

    /// The body as form fields, when it was sent as `application/x-www-form-urlencoded`.
    public var form: [(name: String, value: String)] {
        guard let body, let text = String(data: body, encoding: .utf8) else { return [] }
        func decode(_ part: Substring) -> String {
            let spaced = part.replacingOccurrences(of: "+", with: " ")
            return spaced.removingPercentEncoding ?? spaced
        }
        return text.split(separator: "&").map { pair in
            let halves = pair.split(separator: "=", maxSplits: 1, omittingEmptySubsequences: false)
            return (decode(halves[0]), halves.count > 1 ? decode(halves[1]) : "")
        }
    }

    /// A field of a form body.
    public func formValue(_ name: String) -> String? {
        form.first { $0.name == name }?.value
    }

    /// The header with this name, whatever its case.
    public func header(_ name: String) -> String? {
        headers.first { $0.key.caseInsensitiveCompare(name) == .orderedSame }?.value
    }

    /// A query parameter of the URL.
    public func query(_ name: String) -> String? {
        URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?
            .first { $0.name == name }?.value
    }
}

/// An answer: the status, the headers (names lower-cased), the body and the address finally answered from.
public struct HTTPResponse: Sendable, Hashable {
    public var status: Int
    public var headers: [String: String]
    public var body: Data
    /// The address that answered, after any redirects.
    public var url: URL

    public init(status: Int, headers: [String: String] = [:], body: Data = Data(), url: URL) {
        self.status = status
        self.headers = Dictionary(uniqueKeysWithValues: headers.map { ($0.key.lowercased(), $0.value) })
        self.body = body
        self.url = url
    }

    /// True for a 2xx status.
    public var isOK: Bool { (200..<300).contains(status) }

    /// A header by name, whatever its case.
    public func header(_ name: String) -> String? { headers[name.lowercased()] }

    /// The body as text.
    public var text: String { String(decoding: body, as: UTF8.self) }
}

/// Why a request got no answer.
public enum HTTPError: Error, Sendable, Equatable {
    /// The server didn't answer in time.
    case timedOut
    /// There is no network at all.
    case offline
    /// The request was cancelled (the person left, or the task was cancelled).
    case cancelled
    /// The request was redirected where it must not be.
    case redirected
    /// Any other failure to get an answer (DNS, TLS, a dropped connection).
    case failed(String)

    /// A short description for the technical detail of a notice.
    public var detail: String {
        switch self {
        case .timedOut: "The request timed out."
        case .offline: "The device is offline."
        case .cancelled: "The request was cancelled."
        case .redirected: "The request was redirected."
        case .failed(let message): message
        }
    }
}

/// The network, behind a protocol so logic tests need no network and the app can swap in its own session.
public protocol HTTPClient: Sendable {
    /// Sends a request and returns the answer, whatever its status. Throws `HTTPError` when there is none.
    func send(_ request: HTTPRequest) async throws -> HTTPResponse
}

/// The largest JSON answer read (1 MB), so a server can't send more than a person's device should parse.
public let maxResponseBytes = 1_000_000
/// The most of an HTML page read for its head.
public let maxHTMLBytes = 20_000

extension HTTPClient {
    /// Sends a request, turning any failure to get an answer into `HTTPError`.
    func sendChecked(_ request: HTTPRequest) async throws -> HTTPResponse {
        do {
            return try await send(request)
        } catch let error as HTTPError {
            throw error
        } catch is CancellationError {
            throw HTTPError.cancelled
        } catch {
            throw HTTPError.failed(String(describing: error))
        }
    }
}

extension HTTPResponse {
    /// The body as JSON, or `nil` when it is too large (over `limit`) or isn't JSON.
    public func json(limit: Int = maxResponseBytes) -> JSON? {
        guard body.count <= limit else { return nil }
        return JSON.parse(body)
    }
}
