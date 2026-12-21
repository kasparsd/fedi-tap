/// How a backend counts the length of a post.
public enum CountingRule: Sendable, Codable, Hashable {
    /// Mastodon's rule: a link counts as `urlLength` whatever its own length, a mention counts only its
    /// user name, and the rest is grapheme clusters.
    case mastodon(urlLength: Int)
    /// Grapheme clusters, every character as written (atproto).
    case graphemes
    /// The server states no limit, so nothing is counted.
    case none

    /// The rule a Mastodon-style server gets when it states nothing.
    public static let standard: CountingRule = .mastodon(urlLength: 23)
}

/// What an account's server can do. The interface reads this and never asks which protocol an account uses.
public struct Capabilities: Sendable, Codable, Hashable {
    /// Which actions the cards offer: like, repost, bookmark, reply, follow.
    public var actions: Set<Action>
    /// Who can see a new post, widest first.
    public var visibilities: [Visibility]
    /// How many images a post takes; 0 for none.
    public var maxImages: Int
    /// The image types the server takes (`image/png`), or `nil` when it states none.
    public var imageTypes: [String]?
    /// The most bytes one image may have, when the server says.
    public var maxImageBytes: Int?
    /// The post length limit in the unit of `counting`, or `nil` when there is none.
    public var characterLimit: Int?
    /// How `characterLimit` is counted.
    public var counting: CountingRule
    /// The languages a post can be marked with (ISO 639-1), or empty when the server takes none.
    public var languages: [String]

    public init(
        actions: Set<Action>,
        visibilities: [Visibility],
        maxImages: Int = 0,
        imageTypes: [String]? = nil,
        maxImageBytes: Int? = nil,
        characterLimit: Int? = nil,
        counting: CountingRule = .standard,
        languages: [String] = []
    ) {
        self.actions = actions
        self.visibilities = visibilities
        self.maxImages = maxImages
        self.imageTypes = imageTypes
        self.maxImageBytes = maxImageBytes
        self.characterLimit = characterLimit
        self.counting = counting
        self.languages = languages
    }

    /// True when the account can do `action`.
    public func can(_ action: Action) -> Bool { actions.contains(action) }

    /// True when a post can carry images.
    public var canAttachImages: Bool { maxImages > 0 }

    /// The characters a post counts as, by this account's rule.
    public func count(_ text: String) -> Int {
        switch counting {
        case .mastodon(let urlLength): countCharacters(text, urlLength: urlLength)
        case .graphemes: countGraphemes(text.trimmed)
        case .none: 0
        }
    }

    /// How far over the limit a text is, or `nil` when it fits or there is no limit.
    public func overLimit(_ text: String) -> Int? {
        guard let limit = characterLimit else { return nil }
        let over = count(text) - limit
        return over > 0 ? over : nil
    }
}
