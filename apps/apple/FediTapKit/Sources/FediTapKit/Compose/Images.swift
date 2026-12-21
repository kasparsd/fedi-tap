import Foundation

/// What the composer knows about a picked image, for checking it against a server's limits.
public struct ImageInfo: Sendable, Hashable {
    public var name: String
    public var mimeType: String
    public var byteCount: Int

    public init(name: String, mimeType: String, byteCount: Int) {
        self.name = name
        self.mimeType = mimeType
        self.byteCount = byteCount
    }
}

/// A size in megabytes for display: `2 MB`, `1.5 MB`.
public func megabytes(_ bytes: Int) -> String {
    let value = (Double(bytes) / 1_048_576 * 10).rounded() / 10
    let text = value == value.rounded() ? String(Int(value)) : String(value)
    return "\(text) MB"
}

/// True when an image is over the size the server takes, when it has said; resizing can then help.
public func isTooLarge(_ image: ImageInfo, limit: Int?) -> Bool {
    guard let limit, limit > 0 else { return false }
    return image.byteCount > limit
}

/// Why a picked image can't be used with this server's types at all, or `nil` when it can (or none are
/// known). One that is only too large is kept, to be resized.
public func kindProblem(_ image: ImageInfo, types: [String]?) -> String? {
    guard let types, !image.mimeType.isEmpty, !types.contains(image.mimeType) else { return nil }
    let kind = image.mimeType.split(separator: "/").last.map { $0.uppercased() } ?? image.mimeType
    return "\(image.name) is a \(kind) image, which your server doesn’t take."
}

/// True for an image type.
public func isImage(mimeType: String?) -> Bool { mimeType?.hasPrefix("image/") == true }
