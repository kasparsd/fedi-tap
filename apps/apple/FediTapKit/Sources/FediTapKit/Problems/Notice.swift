/// What a notice's one trailing action does.
public enum NoticeAction: String, Sendable, Hashable {
    case tryAgain = "Try Again"
    case signIn = "Sign In"
    case viewReply = "View Reply"
    /// Only for "nothing to show" (`Notice.Scope.unavailable`).
    case openInBrowser = "Open in Browser"
}

/// A message in the app's one notice system: what to say, how it looks and its single action.
///
/// The words follow the plan: a Title Case status that is a fragment with no full stop ("Can't Reach
/// tiny.example", "Couldn't Like", "Signed Out", "Reply Sent"), and sentences only in `explanation`.
public struct Notice: Sendable, Hashable {
    /// Where a notice shows.
    public enum Scope: Sendable, Hashable {
        /// A row at the bottom of one account's card.
        case account
        /// The accounts that can't act on this link: a compact row each, the reason once in a section footer.
        case otherAccounts
        /// A footer under the section it explains (the composer, the Connect screen).
        case footer
        /// Nothing to show at all: a `ContentUnavailableView`.
        case unavailable
    }

    public var scope: Scope
    /// The Title Case status: "Can't Reach tiny.example".
    public var status: String
    /// True for a failed action the person must retry: the symbol and status turn red, always with text.
    public var isRed: Bool
    /// At most one trailing action.
    public var action: NoticeAction?
    /// A sentence for a footer or a detail screen, or `nil`.
    public var explanation: String?
    /// An SF Symbol name.
    public var symbol: String

    public init(
        scope: Scope,
        status: String,
        isRed: Bool = false,
        action: NoticeAction? = nil,
        explanation: String? = nil,
        symbol: String
    ) {
        self.scope = scope
        self.status = status
        self.isRed = isRed
        self.action = action
        self.explanation = explanation
        self.symbol = symbol
    }

    /// The notice for a finished reply.
    public static let replySent = Notice(
        scope: .account,
        status: "Reply Sent",
        action: .viewReply,
        symbol: "checkmark.circle"
    )
}

extension Problem {
    /// The notice that shows this problem.
    ///
    /// - Parameters:
    ///   - host: The account's server, for "Can't Reach tiny.example".
    ///   - action: The action that failed, for "Couldn't Like".
    ///   - retried: True once Try Again has failed as well: "Can't Reach" and "Signed Out" stay secondary until then.
    ///   - hasContent: False when there is nothing to show at all (offline with nothing cached).
    public func notice(
        host: String,
        action: Action? = nil,
        retried: Bool = false,
        hasContent: Bool = true
    ) -> Notice {
        switch kind {
        case .unreachable(let offline):
            if offline && !hasContent {
                return Notice(
                    scope: .unavailable,
                    status: "No Internet Connection",
                    action: .tryAgain,
                    explanation: "Connect to the internet and try again.",
                    symbol: "wifi.slash"
                )
            }
            return Notice(
                scope: .account,
                status: "Can’t Reach \(host)",
                isRed: retried,
                action: .tryAgain,
                explanation: offline ? "You appear to be offline." : "The server may be down.",
                symbol: "exclamationmark.triangle"
            )
        case .slow(let sent):
            if sent, let action { return failedAction(action, host: host, explanation: message) }
            return Notice(
                scope: .account,
                status: "Can’t Reach \(host)",
                isRed: retried,
                action: .tryAgain,
                explanation: "It didn’t answer in time.",
                symbol: "exclamationmark.triangle"
            )
        case .signedOut:
            return Notice(
                scope: .account,
                status: "Signed Out",
                action: .signIn,
                explanation: "Sign in again to use this account.",
                symbol: "person.crop.circle.badge.exclamationmark"
            )
        case .rejected:
            if let action { return failedAction(action, host: host, explanation: message) }
            return Notice(
                scope: .account,
                status: "Couldn’t Finish",
                isRed: true,
                action: .tryAgain,
                explanation: message,
                symbol: "exclamationmark.circle"
            )
        case .uncertain:
            return Notice(
                scope: .account,
                status: "May Have Gone Through",
                explanation: "Check your account on \(host) before sending again.",
                symbol: "questionmark.circle"
            )
        case .notFound:
            return Notice(
                scope: .unavailable,
                status: "Nothing to Act On Here",
                action: .openInBrowser,
                explanation: message,
                symbol: "link.badge.plus"
            )
        case .notAvailable:
            return Notice(
                scope: .otherAccounts,
                status: "Not Available to This Account",
                explanation: message,
                symbol: "minus.circle"
            )
        case .unsupportedServer:
            return Notice(
                scope: .footer,
                status: "Unsupported Server",
                explanation: message,
                symbol: "xmark.circle"
            )
        case .signIn:
            return Notice(
                scope: .footer,
                status: title,
                explanation: [message, steps].compactMap { $0 }.joined(separator: " "),
                symbol: "xmark.circle"
            )
        case .other:
            return Notice(
                scope: .account,
                status: action?.failed ?? "Something Went Wrong",
                isRed: action != nil,
                action: .tryAgain,
                explanation: message,
                symbol: "exclamationmark.circle"
            )
        }
    }

    private func failedAction(_ action: Action, host: String, explanation: String) -> Notice {
        Notice(
            scope: .account,
            status: action.failed,
            isRed: true,
            action: .tryAgain,
            explanation: explanation,
            symbol: "exclamationmark.circle"
        )
    }
}
