import Foundation

/// Control characters, and the invisible bidirectional and zero-width marks that make text read in a
/// different order or hide inside it. Joiners (U+200C, U+200D) stay: emoji and several scripts need them.
private func isInvisible(_ scalar: Unicode.Scalar) -> Bool {
    switch scalar.value {
    case 0x0000...0x0008, 0x000B, 0x000C, 0x000E...0x001F, 0x007F...0x009F, 0x00AD, 0x061C, 0x180E,
        0x200B, 0x200E, 0x200F, 0x202A...0x202E, 0x2060...0x206F, 0xFEFF, 0xFFF9...0xFFFB:
        true
    default:
        false
    }
}

/// The horizontal spaces that collapse into one (not newlines, which keep paragraphs apart).
private func isHorizontalSpace(_ scalar: Unicode.Scalar) -> Bool {
    switch scalar.value {
    case 0x20, 0x09, 0x0C, 0x0D, 0xA0, 0x2000...0x200A, 0x2028, 0x2029, 0x202F, 0x205F, 0x3000: true
    default: false
    }
}

/// Text cleaned for display and cut to at most `limit` characters (code points, so an emoji is never
/// split), ending in "…" when something was cut. Whitespace is collapsed, invisible and control
/// characters are removed, and the cut prefers a word boundary.
public func cleanText(_ text: String?, limit: Int) -> String {
    let normalised = (text ?? "").precomposedStringWithCanonicalMapping
    // Remove invisible characters, then collapse runs of horizontal space.
    var scalars: [Unicode.Scalar] = []
    for scalar in normalised.unicodeScalars where !isInvisible(scalar) {
        if isHorizontalSpace(scalar) {
            if scalars.last != " " { scalars.append(" ") }
        } else {
            scalars.append(scalar)
        }
    }
    // Trim spaces around line breaks, collapse breaks into one, and trim the ends.
    var tidy: [Unicode.Scalar] = []
    for scalar in scalars {
        if scalar == "\n" {
            while tidy.last == " " || tidy.last == "\n" { tidy.removeLast() }
            tidy.append("\n")
        } else if scalar == " " && tidy.last == "\n" {
            continue
        } else {
            tidy.append(scalar)
        }
    }
    while let last = tidy.last, last == " " || last == "\n" { tidy.removeLast() }
    while let first = tidy.first, first == " " || first == "\n" { tidy.removeFirst() }
    let clean = tidy.isEmpty ? "" : String(String.UnicodeScalarView(tidy))
    guard tidy.count > limit else { return clean }
    let room = max(limit - 1, 0)
    let cut = Array(tidy.prefix(room))
    // Back up to the last space when that costs under a fifth of the text.
    let space = cut.lastIndex { $0 == " " || $0 == "\n" }
    let kept = if let space, Double(space) > Double(room) * 0.8 { Array(cut[..<space]) } else { cut }
    var trimmedEnd = String(String.UnicodeScalarView(kept))
    while let last = trimmedEnd.unicodeScalars.last, last.properties.isWhitespace {
        trimmedEnd.unicodeScalars.removeLast()
    }
    return trimmedEnd + "…"
}

/// A date for display ("Nov 17, 2026"), or empty when the value isn't a date.
public func shortDate(_ value: String?, timeZone: TimeZone = .current) -> String {
    guard let value, let date = parseDate(value) else { return "" }
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_US")
    formatter.timeZone = timeZone
    formatter.dateFormat = "MMM d, yyyy"
    return formatter.string(from: date)
}

/// Reads an ISO 8601 date, with or without fractional seconds or a time.
func parseDate(_ value: String) -> Date? {
    let full = ISO8601DateFormatter()
    full.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    if let date = full.date(from: value) { return date }
    let plain = ISO8601DateFormatter()
    plain.formatOptions = [.withInternetDateTime]
    if let date = plain.date(from: value) { return date }
    let day = ISO8601DateFormatter()
    day.formatOptions = [.withFullDate]
    day.timeZone = TimeZone(identifier: "UTC") ?? .current
    return day.date(from: value)
}
