import Foundation

/// Elements whose contents are never prose: dropped whole, so script and style code never shows as text.
private let nonProse: Set<String> = [
    "script", "style", "template", "noscript", "iframe", "object", "embed", "svg", "math", "head", "title",
]

private let namedEntities: [String: String] = [
    "amp": "&", "lt": "<", "gt": ">", "quot": "\"", "apos": "'", "nbsp": "\u{00A0}", "hellip": "…",
    "mdash": "—", "ndash": "–", "lsquo": "‘", "rsquo": "’", "ldquo": "“", "rdquo": "”", "copy": "©",
    "reg": "®", "trade": "™", "middot": "·", "bull": "•", "laquo": "«", "raquo": "»", "euro": "€",
    "times": "×", "deg": "°", "eacute": "é", "egrave": "è", "agrave": "à", "uuml": "ü", "ouml": "ö",
    "auml": "ä", "szlig": "ß", "ntilde": "ñ", "ccedil": "ç",
]

/// Decodes the character references of a text (`&amp;`, `&#8217;`, `&#x1F600;`). Unknown ones stay as written.
func decodeEntities(_ text: String) -> String {
    guard text.contains("&") else { return text }
    var result = ""
    var rest = Substring(text)
    while let amp = rest.firstIndex(of: "&") {
        result += rest[..<amp]
        let after = rest[rest.index(after: amp)...]
        if let semi = after.prefix(12).firstIndex(of: ";") {
            let name = String(after[..<semi])
            if let replacement = entity(name) {
                result += replacement
                rest = after[after.index(after: semi)...]
                continue
            }
        }
        result.append("&")
        rest = after
    }
    return result + rest
}

private func entity(_ name: String) -> String? {
    if name.hasPrefix("#") {
        let digits = name.dropFirst()
        let value = digits.first == "x" || digits.first == "X"
            ? UInt32(digits.dropFirst(), radix: 16)
            : UInt32(digits, radix: 10)
        return value.flatMap(Unicode.Scalar.init).map { String($0) }
    }
    return namedEntities[name]
}

/// Server HTML as plain text, capped at `limit` characters. Remote markup only ever reaches the app as
/// text: every tag is dropped along with the contents of script, style and similar elements, character
/// references are decoded, paragraph ends and line breaks become newlines, and the result is cleaned by
/// `cleanText`. A small tolerant scanner, not an HTML parser: nothing in it runs or loads.
public func plainText(html: String?, limit: Int) -> String {
    guard let html else { return "" }
    let markup = String(html.prefix(maxHTMLBytes))
    var output = ""
    var index = markup.startIndex
    var skipping: String?
    while index < markup.endIndex {
        guard markup[index] == "<" else {
            let next = markup[index...].firstIndex(of: "<") ?? markup.endIndex
            if skipping == nil { output += decodeEntities(String(markup[index..<next])) }
            index = next
            continue
        }
        // Comments end at "-->".
        if markup[index...].hasPrefix("<!--") {
            if let end = markup.range(of: "-->", range: index..<markup.endIndex) {
                index = end.upperBound
            } else {
                index = markup.endIndex
            }
            continue
        }
        guard let close = markup[index...].firstIndex(of: ">") else {
            // An unclosed tag: what follows is not text anyone meant to show.
            break
        }
        let inner = markup[markup.index(after: index)..<close]
        index = markup.index(after: close)
        let isClosing = inner.hasPrefix("/")
        let name = inner.drop { $0 == "/" }
            .prefix { $0.isLetter || $0.isNumber }
            .lowercased()
        if let element = skipping {
            if isClosing && name == element { skipping = nil }
            continue
        }
        if !isClosing && nonProse.contains(name) && !inner.hasSuffix("/") {
            skipping = name
        } else if (isClosing && name == "p") || (!isClosing && name == "br") {
            output += "\n"
        }
    }
    return cleanText(output, limit: limit)
}
