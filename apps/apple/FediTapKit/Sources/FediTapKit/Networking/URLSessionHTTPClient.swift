import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// The `HTTPClient` the apps use, on `URLSession`.
///
/// No cookies and no cache: every request is what it looks like, and no server learns anything from the
/// last one.
public struct URLSessionHTTPClient: HTTPClient {
    private let session: URLSession

    /// Makes a client on an ephemeral session (no cookies, credentials or cache are kept).
    public init(configuration: URLSessionConfiguration = .ephemeral) {
        configuration.httpCookieStorage = nil
        configuration.httpShouldSetCookies = false
        configuration.urlCache = nil
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        self.session = URLSession(configuration: configuration)
    }

    public func send(_ request: HTTPRequest) async throws -> HTTPResponse {
        var urlRequest = URLRequest(url: request.url, timeoutInterval: request.timeout)
        urlRequest.httpMethod = request.method
        urlRequest.httpBody = request.body
        for (name, value) in request.headers { urlRequest.setValue(value, forHTTPHeaderField: name) }
        let delegate = RedirectPolicy(follows: request.followsRedirects)
        do {
            let (data, response) = try await session.data(for: urlRequest, delegate: delegate)
            guard let http = response as? HTTPURLResponse else {
                throw HTTPError.failed("The answer wasn’t HTTP.")
            }
            var headers: [String: String] = [:]
            for (name, value) in http.allHeaderFields {
                if let name = name as? String, let value = value as? String { headers[name] = value }
            }
            return HTTPResponse(
                status: http.statusCode,
                headers: headers,
                body: data,
                url: http.url ?? request.url
            )
        } catch let error as HTTPError {
            throw error
        } catch let error as URLError {
            switch error.code {
            case .timedOut: throw HTTPError.timedOut
            case .notConnectedToInternet, .dataNotAllowed, .internationalRoamingOff:
                throw HTTPError.offline
            case .cancelled:
                if delegate.refusedRedirect { throw HTTPError.redirected }
                throw HTTPError.cancelled
            default: throw HTTPError.failed(error.localizedDescription)
            }
        } catch is CancellationError {
            throw HTTPError.cancelled
        }
    }
}

/// Refuses redirects for requests that must not follow them.
private final class RedirectPolicy: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    private let follows: Bool
    // Written once from the session's delegate queue, read after the task ends.
    private let refused = RefusedFlag()

    init(follows: Bool) { self.follows = follows }

    var refusedRedirect: Bool { refused.value }

    func urlSession(
        _ session: URLSession,
        task: URLSessionTask,
        willPerformHTTPRedirection response: HTTPURLResponse,
        newRequest request: URLRequest,
        completionHandler: @escaping @Sendable (URLRequest?) -> Void
    ) {
        if follows {
            completionHandler(request)
        } else {
            refused.set()
            completionHandler(nil)
        }
    }
}

private final class RefusedFlag: @unchecked Sendable {
    private let lock = NSLock()
    private var flag = false
    var value: Bool { lock.withLock { flag } }
    func set() { lock.withLock { flag = true } }
}
