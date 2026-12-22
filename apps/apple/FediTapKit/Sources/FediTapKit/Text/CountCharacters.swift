import Foundation

/// How many characters a post counts as, the way Mastodon counts: a link is a fixed length whatever its
/// own, a mention is only the user name (not the server), and the rest is grapheme clusters, so a letter
/// built from a base and a combining accent, or an emoji of several code points, is one. `text` is the
/// whole post as the server will see it, including any mention added for delivery.
public func countCharacters(_ text: String, urlLength: Int = 23) -> Int {
    let links = text.trimmed.replacing(#/(?i)https?://[^\s]+/#, with: String(repeating: "x", count: urlLength))
    let flat = links.replacing(
        #/(^|[^A-Za-z0-9_/@])@([A-Za-z0-9_.-]+)(?:@[A-Za-z0-9_.-]+\.[A-Za-z0-9_-]+)?/#
    ) { match in
        "\(match.output.1)@\(match.output.2)"
    }
    return countGraphemes(flat)
}

/// How long a text is as a person sees it: extended grapheme clusters.
public func countGraphemes(_ text: String) -> Int {
    text.count
}
