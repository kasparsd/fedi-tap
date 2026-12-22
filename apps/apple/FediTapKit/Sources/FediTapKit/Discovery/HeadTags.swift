import Foundation

/// What a web page says about itself in its `<head>`: the `<link>` and `<meta>` tags that name the same
/// thing on another network (an ActivityPub object, an atproto record, an author's account). Read as
/// text by a small tolerant scanner, never as markup, so nothing in a page runs, loads or can break it.
public struct HeadTag: Sendable, Hashable {
    /// `link` or `meta`.
    public var tag: String
    /// The attributes, names lower-cased.
    public var attributes: [String: String]

    public init(tag: String, attributes: [String: String] = [:]) {
        self.tag = tag
        self.attributes = attributes
    }

    public subscript(name: String) -> String? { attributes[name] }

    /// True when a `link`'s `rel` (a space-separated list) lists `word`.
    public func hasRel(_ word: String) -> Bool {
        tag == "link" && (self["rel"] ?? "").lowercased().split(whereSeparator: \.isWhitespace).contains { $0 == word }
    }
}

/// The attributes of every `<link>` and `<meta>` tag of the markup, in order.
public func headTags(_ markup: String) -> [HeadTag] {
    markup.matches(of: #/(?i)<(link|meta)\b[^>]*>/#).map { tagMatch in
        var attributes: [String: String] = [:]
        let whole = String(tagMatch.output.0)
        for match in whole.matches(of: #/(?i)([a-z][a-z0-9:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/#) {
            let value = match.output.2 ?? match.output.3 ?? ""
            attributes[match.output.1.lowercased()] = decodeEntities(String(value))
        }
        return HeadTag(tag: tagMatch.output.1.lowercased(), attributes: attributes)
    }
}

/// The most of a page read for its head.
public let maxHeadBytes = 256 * 1024

/// The head tags of an HTML page and its address.
public struct PageHead: Sendable, Hashable {
    public var page: URL
    public var tags: [HeadTag]
}

/// The tags in the head of an HTML page at `link`, or `nil` when it can't be read from here: not HTTPS,
/// not HTML, an error, or no answer. Read no further than the end of `<head>` or 256 kB.
public func readPage(_ link: URL, http: any HTTPClient) async -> PageHead? {
    guard let page = httpsURL(link),
        let response = try? await http.sendChecked(HTTPRequest(url: page, headers: ["Accept": "text/html"])),
        response.isOK,
        (response.header("content-type") ?? "").lowercased().contains("html")
    else { return nil }
    var text = String(decoding: response.body.prefix(maxHeadBytes), as: UTF8.self)
    if let end = text.firstRange(of: #/(?i)</head\s*>/#) { text = String(text[..<end.upperBound]) }
    return PageHead(page: page, tags: headTags(text))
}
