import Foundation

extension String {
    /// The text without leading and trailing whitespace and newlines (JavaScript's `trim`).
    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
}
