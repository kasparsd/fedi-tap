import Foundation

/// The up-to-date version stamped on accounts. Raise it when a release starts saving something new, so
/// every account fills it in.
public let refreshVersion = 3

/// An account's photo and links are refreshed when older than this.
public let refreshMaxAge: TimeInterval = 24 * 60 * 60

/// What marks an account as up to date now.
public func refreshStamp(now: Date = Date()) -> RefreshStamp {
    RefreshStamp(at: now, version: refreshVersion)
}

/// True when an account is due a refresh: never refreshed, by an older version, or more than a day ago.
/// A time ahead of the clock says nothing, so it is due too.
public func isStale(_ account: Account, now: Date = Date()) -> Bool {
    guard let stamp = account.refreshed, stamp.version == refreshVersion else { return true }
    let age = now.timeIntervalSince(stamp.at)
    return !(age >= 0 && age < refreshMaxAge)
}

/// `user@host` to its two parts, split at the last `@`.
public func handleParts(_ handle: String) -> (user: String, host: String) {
    guard let at = handle.lastIndex(of: "@") else { return (handle, "") }
    return (String(handle[..<at]), String(handle[handle.index(after: at)...]))
}

/// The letters and digits of a text, as whole characters.
private func letters(_ text: String) -> [String] {
    text.compactMap { character in
        character.unicodeScalars.contains { $0.properties.isAlphabetic || $0.properties.numericType != nil }
            ? String(character) : nil
    }
}

// Uppercase only when it stays the same length ("ß" would become "SS").
private func capital(_ part: String) -> String {
    let upper = part.uppercased()
    return upper.count == part.count ? upper : part
}

/// The letters for each handle's monogram: the first letter of the username. Handles that would look
/// alike get a second one, from the host first and then from the username.
public func initials(_ handles: [String]) -> [String] {
    let options: [[String]] = handles.map { handle in
        let (user, host) = handleParts(handle)
        let u = letters(user)
        let h = letters(host)
        let first = capital(u.first ?? "?")
        return [
            first,
            first + capital(h.first ?? ""),
            first + (u.dropFirst().first ?? ""),
            first + capital(h.dropFirst().first ?? ""),
        ]
    }
    var level = [Int](repeating: 0, count: handles.count)
    for step in 1..<4 {
        let labels = options.indices.map { options[$0][level[$0]] }
        for index in labels.indices where labels.filter({ $0 == labels[index] }).count > 1 {
            level[index] = step
        }
    }
    return options.indices.map { options[$0][level[$0]] }
}

/// The HTTPS address of a profile image: a string, an ActivityStreams Image or Link, or a list of those.
/// Mastodon's "missing.png" placeholder counts as no photo.
public func photoURL(_ value: JSON) -> URL? {
    let first = value.array != nil ? value[0] : value
    let link = first["url"].isNull ? (first["href"].isNull ? first : first["href"]) : first["url"]
    let inner = link.array != nil ? link[0] : link
    let address = inner["href"].isNull ? inner : inner["href"]
    guard let url = httpsURL(address.string), !url.path.hasSuffix("/missing.png") else { return nil }
    return url
}
