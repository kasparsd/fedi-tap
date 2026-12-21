import Foundation

/// The most images a post carries in the composer (a server may take fewer).
public let maxComposerImages = 4

private func isWordCharacter(_ character: Character) -> Bool {
    character == "_" || character.isLetter || character.isNumber
}

/// True when `text` mentions exactly this handle: not as part of an email, a URL or a longer handle.
public func hasMention(_ text: String, handle: String) -> Bool {
    guard !handle.isEmpty else { return false }
    // Links are not prose: a handle inside one doesn't count.
    let prose = text.replacing(#/(?i)https?://[^\s]+/#, with: " ")
    var searchRange = prose.startIndex..<prose.endIndex
    while let found = prose.range(of: handle, options: [.caseInsensitive], range: searchRange) {
        let before = found.lowerBound > prose.startIndex ? prose[prose.index(before: found.lowerBound)] : nil
        let after = found.upperBound < prose.endIndex ? prose[found.upperBound] : nil
        let startsClean = before.map { !isWordCharacter($0) && $0 != "/" && $0 != "@" } ?? true
        var endsClean = true
        if let after {
            if isWordCharacter(after) || after == "@" || after == "-" {
                endsClean = false
            } else if after == ".", let next = prose[found.upperBound...].dropFirst().first,
                next.isLetter || next.isNumber
            {
                endsClean = false
            }
        }
        if startsClean && endsClean { return true }
        searchRange = found.upperBound..<prose.endIndex
    }
    return false
}

/// True when the text starts with the handle followed by a space or the end: the part a toggle owns.
public func leadsWithMention(_ text: String, handle: String) -> Bool {
    guard !handle.isEmpty, text.lowercased().hasPrefix(handle.lowercased()) else { return false }
    let rest = text.dropFirst(handle.count)
    return rest.isEmpty || rest.first?.isWhitespace == true
}

/// Adds the handle and a space at the start, or removes it (with its single space) when it leads.
public func toggleMention(_ text: String, handle: String) -> String {
    guard leadsWithMention(text, handle: handle) else { return "\(handle) \(text)" }
    let rest = text.dropFirst(handle.count)
    return String(rest.first == " " ? rest.dropFirst() : rest)
}

/// `text` with `link` added as plain text on a line of its own: a draft that is empty becomes the link,
/// anything written stays above it. The link is only words in the post, never a reference.
public func withLink(_ text: String, link: String) -> String {
    var written = text
    while let last = written.last, last.isWhitespace { written.removeLast() }
    return written.isEmpty ? "\(link)\n\n" : "\(written)\n\n\(link)\n\n"
}
