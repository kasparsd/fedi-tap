import Foundation

/// A help page offered with a problem.
public struct HelpLink: Sendable, Hashable {
    public var url: URL
    public var text: String
    public init(url: URL, text: String) {
        self.url = url
        self.text = text
    }
}

/// A failure the person can act on: what kind it is, a title, one sentence of cause, optional steps,
/// a help link and technical detail (HTTP codes, raw messages). `notice(host:)` turns it into the words
/// and look of the app's one notice system.
public struct Problem: Error, Sendable, Equatable {
    /// What happened, for choosing a notice. Words are never matched.
    public enum Kind: Sendable, Hashable {
        /// Anything without a more specific kind.
        case other
        /// No answer: the server is down, blocked or the device is offline.
        case unreachable(offline: Bool)
        /// The server answered too slowly. `sent` is true for a request that changes something and may have gone through.
        case slow(sent: Bool)
        /// The session ended or the token was refused: the person signs in again.
        case signedOut
        /// The server refused an action.
        case rejected
        /// The server's answer was unclear, so it may already have gone through.
        case uncertain
        /// The link isn't a post or profile this account's server can open.
        case notFound
        /// The account's network can't read the link at all.
        case notAvailable
        /// The server speaks none of the APIs FediTap supports.
        case unsupportedServer
        /// Signing in failed or was cancelled.
        case signIn
    }

    public var kind: Kind
    public var title: String
    public var message: String
    public var steps: String?
    public var help: HelpLink?
    public var detail: String?
    /// For a link that may be an ordinary web page: the link, so a post that includes it can be offered.
    public var postLink: URL?
    /// The link to open in a browser so the person can see what it is.
    public var viewLink: URL?
    /// True when the session ended: asking again can't help until the person signs in.
    public var sessionEnded: Bool { kind == .signedOut }
    /// True when the request may have gone through.
    public var ambiguous: Bool { kind == .uncertain }

    public init(
        _ kind: Kind = .other,
        title: String,
        message: String,
        steps: String? = nil,
        help: HelpLink? = nil,
        detail: String? = nil,
        postLink: URL? = nil,
        viewLink: URL? = nil
    ) {
        self.kind = kind
        self.title = title
        self.message = message
        self.steps = steps
        self.help = help
        self.detail = detail
        self.postLink = postLink
        self.viewLink = viewLink
    }
}

extension Problem: LocalizedError {
    public var errorDescription: String? { message }
}

extension Problem {
    /// Any failure as a `Problem`, with a default title when it has none.
    public static func of(_ failure: any Error, title: String = "Something Went Wrong") -> Problem {
        if let problem = failure as? Problem { return problem }
        if let http = failure as? HTTPError { return networkProblem(http) }
        if failure is CancellationError {
            return Problem(title: title, message: "It was cancelled.")
        }
        return Problem(title: title, message: failure.localizedDescription)
    }

    /// The server can't find what the link points at, which is also what a link to an ordinary web page looks like.
    public static func linkNotFound(_ target: String, detail: String? = nil) -> Problem {
        Problem(
            .notFound,
            title: "Couldn’t open this link",
            message: "Your server can’t find it. It may be private, deleted or blocked, or the link may not be a post or profile.",
            steps: "FediTap opens posts and profiles from the servers it supports. Check the link, or open it in your browser to see what it is.",
            detail: detail,
            postLink: URL(string: target),
            viewLink: URL(string: target)
        )
    }

    /// A request that never got an answer. A timeout is the server being slow, and for a request that
    /// changes something (`sent`) it may still have gone through, so the person is told to check first.
    public static func networkProblem(_ error: HTTPError, sent: Bool = false) -> Problem {
        switch error {
        case .timedOut:
            return Problem(
                .slow(sent: sent),
                title: "Your server took too long.",
                message: sent
                    ? "It may still have gone through. Check before you try again."
                    : "It didn’t answer in time. Try again in a moment.",
                detail: "The request timed out."
            )
        case .offline:
            return Problem(
                .unreachable(offline: true),
                title: "Couldn’t reach your server.",
                message: "You appear to be offline.",
                steps: "Reconnect and try again.",
                detail: error.detail
            )
        case .cancelled:
            return Problem(title: "Cancelled", message: "The request was cancelled.", detail: error.detail)
        case .redirected:
            return Problem(
                .other,
                title: "Connection was redirected",
                message: "The address redirected the request, which isn’t allowed.",
                steps: "Ask the server administrator to check the advertised address.",
                detail: error.detail
            )
        case .failed:
            return Problem(
                .unreachable(offline: false),
                title: "Couldn’t reach your server.",
                message: "It may be down, or you’re offline.",
                steps: "Check your connection and try again.",
                detail: error.detail
            )
        }
    }

    /// The server's addresses don't match each other or the account's own site.
    public static func mismatch(_ cause: String, detail: String? = nil) -> Problem {
        Problem(
            title: "Connection settings don’t match",
            message: cause,
            steps: "Ask the server administrator to check the site address and OAuth settings.",
            detail: detail
        )
    }

    /// The server sent more data than the app accepts.
    public static func tooLarge() -> Problem {
        Problem(
            title: "Response too large",
            message: "Your server sent more data than FediTap accepts.",
            detail: "Limit: \(maxResponseBytes) bytes"
        )
    }

    /// The server refused the authorization request.
    public static func oauth(_ error: String?, description: String? = nil) -> Problem {
        let detail = String([error, description].compactMap { $0 }.filter { !$0.isEmpty }
            .joined(separator: " — ").prefix(500))
        if error == "access_denied" {
            return Problem(
                .signIn,
                title: "Connection cancelled",
                message: "Your server didn’t allow access.",
                steps: "Try again and approve FediTap on your server.",
                detail: detail
            )
        }
        return Problem(
            .signIn,
            title: "Connection failed",
            message: "Your server refused it.",
            steps: "Try again. If it keeps failing, check the account on your server.",
            detail: detail
        )
    }

    /// Sign-in couldn't finish.
    public static func signIn(_ cause: String, detail: String? = nil) -> Problem {
        Problem(
            .signIn,
            title: "Connection couldn’t finish",
            message: cause,
            steps: "Try connecting again.",
            detail: detail
        )
    }

    /// The session ended: the person signs in again as this account.
    public static func sessionEnded(handle: String) -> Problem {
        Problem(.signedOut, title: "Connection expired", message: "Sign in again as \(handle).")
    }

    /// The server refused the token (HTTP 401) even after renewing it.
    public static func refused() -> Problem {
        Problem(
            .signedOut,
            title: "Connection refused",
            message: "Sign in to this account again.",
            steps: "Open Accounts, choose the account, then sign in again.",
            detail: "HTTP 401"
        )
    }

    /// The server's answer didn't say whether it went through.
    public static func uncertain(_ detail: String? = nil) -> Problem {
        Problem(
            .uncertain,
            title: "It may already have gone through",
            message: "Your server didn’t answer clearly. Check your account on your server before sending again.",
            detail: detail
        )
    }

    /// The server speaks none of the APIs the app supports. The wording names no protocol; the backends say theirs in `detail`.
    public static func unsupportedServer(_ detail: String? = nil) -> Problem {
        Problem(
            .unsupportedServer,
            title: "Server not supported",
            message: "It has none of the APIs FediTap supports.",
            steps: "Use a server with a supported API. The README lists them.",
            detail: detail
        )
    }

    /// The account's network can't read this link, for the section of accounts that can't act on it.
    public static func notAvailable(_ reason: String) -> Problem {
        Problem(.notAvailable, title: "Not available to this account", message: reason)
    }

    /// The server refused an action or a post with this reason.
    public static func rejected(status: Int, reason: String? = nil) -> Problem {
        let suffix = reason.map { ": \($0.prefix(200))" } ?? ""
        return Problem(
            .rejected,
            title: "Your server rejected it",
            message: "Your server rejected it.",
            steps: "Try again in a moment.",
            detail: "HTTP \(status)\(suffix)"
        )
    }
}
