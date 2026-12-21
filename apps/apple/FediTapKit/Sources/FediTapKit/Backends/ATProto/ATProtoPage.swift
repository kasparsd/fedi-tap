import Foundation

/// The records a web page names for itself, as `at://` addresses (`nil` for any it doesn't).
///
/// A site publishing to atproto names its records in its head: `<meta name="at:alternate">` for the
/// Bluesky post that carries the conversation, `<link rel="site.standard.document">` (or
/// `<meta name="at:canonical">`) for the long-form record, and `<link rel="site.standard.publication">`
/// for the site's own account.
public struct PageRecords: Sendable, Hashable {
    /// The Bluesky post that carries the conversation.
    public var alternate: String?
    /// The long-form record.
    public var document: String?
    /// The site's own account (what a front page names).
    public var publication: String?
}

/// Reads the atproto records out of a page's head tags.
public func pageRecords(_ tags: [HeadTag]) -> PageRecords {
    func meta(_ name: String) -> String? {
        tags.first { $0.tag == "meta" && $0["name"] == name && AtURI($0["content"]) != nil }?["content"]
    }
    func link(_ rel: String) -> String? {
        tags.first { $0.hasRel(rel) && AtURI($0["href"]) != nil }?["href"]
    }
    return PageRecords(
        alternate: meta("at:alternate"),
        document: link("site.standard.document") ?? meta("at:canonical"),
        publication: link("site.standard.publication")
    )
}
