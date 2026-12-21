import Foundation

/// A parsed URL only when it is plain HTTPS without credentials, normalised the way a browser does
/// (lower-case host, no default port, `/` for an empty path). Anything else is `nil`.
public func httpsURL(_ value: String?) -> URL? {
    guard let value, !value.isEmpty, var components = URLComponents(string: value) else { return nil }
    guard components.scheme?.lowercased() == "https",
        components.user == nil, components.password == nil,
        let host = components.host, !host.isEmpty
    else { return nil }
    components.scheme = "https"
    components.host = host.lowercased()
    if components.port == 443 { components.port = nil }
    if components.path.isEmpty { components.path = "/" }
    return components.url
}

/// `httpsURL` for a value that may be a URL already.
public func httpsURL(_ value: URL?) -> URL? {
    httpsURL(value?.absoluteString)
}

extension URL {
    /// The scheme, host and non-default port, as a browser's `URL.origin`: `https://example.com`.
    public var origin: String {
        guard let scheme, let host else { return "" }
        let named = host.lowercased()
        let defaultPort = scheme == "https" ? 443 : (scheme == "http" ? 80 : nil)
        if let port, port != defaultPort { return "\(scheme)://\(named):\(port)" }
        return "\(scheme)://\(named)"
    }

    /// The whole address as text (a browser's `href`).
    public var href: String { absoluteString }
}

/// The link schemes the system hands to the app (the web app's `web+` links).
public let linkSchemes = ["web+activitypub", "web+follow", "web+reply", "web+share"]

/// A `web+` link read as its scheme and HTTPS address.
public struct ProtocolLink: Sendable, Hashable {
    public var scheme: String
    public var url: URL
}

/// A `web+` link to its scheme and HTTPS address. The address follows the scheme without its
/// `https://` (`web+follow:example.social/@alice`), though a link that keeps it is read too.
public func protocolLink(_ value: String?) -> ProtocolLink? {
    guard let value,
        let match = value.wholeMatch(of: #/(?i)(web\+[a-z]+):(?:(?:https:)?//)?(.+)/#)
    else { return nil }
    let scheme = match.output.1.lowercased()
    let rest = String(match.output.2)
    guard linkSchemes.contains(scheme), !rest.lowercased().hasPrefix("http:"),
        let url = httpsURL("https://\(rest)")
    else { return nil }
    return ProtocolLink(scheme: scheme, url: url)
}

/// The link a share arrived with: `url` when it is HTTPS or a `web+` link, else the first HTTPS link
/// inside `text` (some apps put the link there, with words around it).
public func sharedLink(url: String? = nil, text: String? = nil) -> URL? {
    let inText = text?.firstMatch(of: #/https://\S+/#).map { String($0.output) }
    return httpsURL(url) ?? protocolLink(url)?.url ?? httpsURL(inText)
}

/// An HTTPS URL that lives on the account's own origin and has no fragment.
public func homeEndpoint(_ value: String?, origin: String) -> URL? {
    guard let url = httpsURL(value), url.origin == origin, url.fragment == nil else { return nil }
    return url
}

/// A handle read as its normalised `user@host` and the HTTPS origin of its host.
public struct ParsedHandle: Sendable, Hashable {
    public var handle: String
    public var origin: String
}

/// `@user@host` (or `user@host`, `acct:user@host`) to its handle and HTTPS origin.
public func parseHandle(_ value: String?) -> ParsedHandle? {
    guard let value,
        let match = value.wholeMatch(of: #/(?:acct:)?@?([^@\s/?\#]+)@([^@\s/?\#:\\]+)/#),
        let domain = httpsURL("https://\(match.output.2)"),
        let host = domain.host
    else { return nil }
    return ParsedHandle(handle: "\(match.output.1)@\(host)", origin: domain.origin)
}

/// The HTTPS origin of a server named by itself: a bare domain (`mastodon.social`) or a link to its
/// front page. Anything with a user or a path is not one.
public func instanceOrigin(_ value: String?) -> String? {
    guard let value else { return nil }
    let text = value.trimmed
    let named: String
    if text.lowercased().hasPrefix("https://") {
        named = text
    } else if text.wholeMatch(of: #/[^@\s/?\#:\\]+\.[^@\s/?\#:\\]+/#) != nil {
        named = "https://\(text)"
    } else {
        return nil
    }
    guard let url = httpsURL(named), url.path == "/", url.query == nil, url.fragment == nil else {
        return nil
    }
    return url.origin
}
