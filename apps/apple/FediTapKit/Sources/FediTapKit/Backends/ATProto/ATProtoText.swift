import Foundation

/// Bluesky's limit for a post, in graphemes. The server also limits the text to 3000 bytes.
public let atprotoMaxGraphemes = 300
public let atprotoMaxBytes = 3000

/// How long a post is: graphemes, with a link counting as the characters it is written with.
public func countAtprotoPost(_ text: String) -> Int {
    countGraphemes(text.trimmed)
}

/// True when the text is more than the server takes: too many graphemes or bytes.
public func atprotoPostTooLong(_ text: String) -> Bool {
    countAtprotoPost(text) > atprotoMaxGraphemes || text.trimmed.utf8.count > atprotoMaxBytes
}

/// A feature of a post's text that a byte range marks: a link, a mention (by DID) or a hashtag. A post is
/// plain text plus these; nothing is linked unless a facet says so.
public struct RichTextFacet: Sendable, Hashable {
    public enum Feature: Sendable, Hashable {
        case link(uri: String)
        case mention(did: String)
        case tag(String)
    }

    /// The UTF-8 byte range of the text the facet covers.
    public var byteStart: Int
    public var byteEnd: Int
    public var feature: Feature

    public init(byteStart: Int, byteEnd: Int, feature: Feature) {
        self.byteStart = byteStart
        self.byteEnd = byteEnd
        self.feature = feature
    }
}

/// Punctuation that ends a sentence rather than an address.
private func trimmedLink(_ link: Substring) -> Substring {
    var end = link.endIndex
    while end > link.startIndex, ".,;:!?'\"".contains(link[link.index(before: end)]) {
        end = link.index(before: end)
    }
    // A closing bracket belongs to the link only when it opened one inside it.
    while end > link.startIndex, link[link.index(before: end)] == ")", !link[..<end].contains("(") {
        end = link.index(before: end)
    }
    return link[..<end]
}

/// The facets of `text`. `lookup(handle)` gives a mentioned handle's DID (or `nil` for a handle that
/// doesn't exist, which then stays plain text). Each facet's byte range is that of its own text.
public func richTextFacets(
    _ text: String,
    lookup: @Sendable (String) async -> String?
) async -> [RichTextFacet] {
    var found: [RichTextFacet] = []
    func mark(at start: String.Index, lead: Substring, body: String, feature: RichTextFacet.Feature) {
        let before = text[..<start].utf8.count + lead.utf8.count
        found.append(RichTextFacet(byteStart: before, byteEnd: before + body.utf8.count, feature: feature))
    }

    for match in text.matches(of: #/(?i)(^|[\s(])(https?://[^\s]+)/#) {
        let link = trimmedLink(match.output.2)
        guard let url = URL(string: String(link)), url.scheme != nil, url.host != nil else { continue }
        mark(at: match.range.lowerBound, lead: match.output.1, body: String(link), feature: .link(uri: url.absoluteString))
    }

    let mentionPattern = #/(?i)(^|[\s(])@((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?)(?![A-Za-z0-9_@-])/#
    for match in text.matches(of: mentionPattern) {
        if let did = await lookup(match.output.2.lowercased()) {
            mark(at: match.range.lowerBound, lead: match.output.1, body: "@\(match.output.2)", feature: .mention(did: did))
        }
    }

    // A hashtag is not only digits, and the punctuation of a sentence after it is not part of it.
    let tagPattern = #/(^|\s)#([^\s#.,;:!?()\[\]"']*[^\s#.,;:!?()\[\]"'0-9][^\s#.,;:!?()\[\]"']*)/#
    for match in text.matches(of: tagPattern) where match.output.2.utf16.count <= 64 {
        mark(at: match.range.lowerBound, lead: match.output.1, body: "#\(match.output.2)", feature: .tag(String(match.output.2)))
    }

    // A link's own text can hold what looks like a mention or a tag: the first facet of a range wins.
    let sorted = found.enumerated().sorted {
        $0.element.byteStart != $1.element.byteStart ? $0.element.byteStart < $1.element.byteStart : $0.offset < $1.offset
    }.map(\.element)
    var kept: [RichTextFacet] = []
    for facet in sorted where kept.isEmpty || facet.byteStart >= kept[kept.count - 1].byteEnd {
        kept.append(facet)
    }
    return kept
}
