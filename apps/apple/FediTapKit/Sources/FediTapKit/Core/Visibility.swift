/// Who can see a post, in the words of the Mastodon API, widest first.
///
/// The raw values are what servers send. A network that has only some of these (atproto is public
/// only) says so in its `Capabilities`.
public enum Visibility: String, Sendable, Codable, Hashable, CaseIterable {
    case `public`
    case unlisted
    case `private`
    case direct

    /// The label a person sees ("Followers only" is Mastodon's own name for `private`).
    public var label: String {
        switch self {
        case .public: "Public"
        case .unlisted: "Unlisted"
        case .private: "Followers Only"
        case .direct: "Mentioned People Only"
        }
    }

    /// 0 for the widest audience, increasing as the audience narrows.
    public var narrowness: Int {
        Self.allCases.firstIndex(of: self) ?? 0
    }
}
