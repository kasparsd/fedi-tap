import Foundation

public let mostSuggestions = 6

/// Servers to offer for what has been typed, most popular first. `@you@exa` offers `@you@example.com`
/// style completions of the part after the second `@`; a bare `exa` offers the servers themselves.
public func suggestInstances(_ value: String?, limit: Int = mostSuggestions) -> [String] {
    let text = (value ?? "").trimmed
    if text.isEmpty || text.contains(where: { $0.isWhitespace || $0 == "/" || $0 == ":" }) { return [] }
    let at = text.lastIndex(of: "@")
    // `@name` is a username still being typed: no server yet.
    if let at, at == text.startIndex { return [] }
    let lead = at.map { String(text[..<text.index(after: $0)]) } ?? ""
    let typed = at.map { String(text[text.index(after: $0)...]) } ?? text
    let wanted = typed.lowercased()
    let starts = popularInstances.filter { $0.hasPrefix(wanted) }
    let inside = popularInstances.filter { !$0.hasPrefix(wanted) && $0.contains(wanted) }
    return (starts + inside).filter { $0 != wanted }.prefix(limit).map { lead + $0 }
}

/// The servers FediTap suggests, most popular first.
public var suggestedInstanceList: [String] { popularInstances }
