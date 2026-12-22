import Foundation

/// The OAuth addresses found for a server, all on its own origin.
struct OAuthEndpoints: Sendable, Hashable {
    var authorize: URL
    var token: URL
    var issuer: String
    var requireIssuer: Bool
}

/// Finding accounts and addresses on a Fediverse server: WebFinger, actor documents, OAuth metadata.
/// Ported from `src/lib/discovery.js`; shared by the ActivityPub and Mastodon backends.
struct FediverseDiscovery: Sendable {
    let http: any HTTPClient

    /// A WebFinger `self` link that names an ActivityPub actor.
    static func isActorLink(_ link: JSON) -> Bool {
        guard link["rel"].string == "self" else { return false }
        let type = link["type"].string ?? ""
        if type.wholeMatch(of: #/(?i)application/activity\+json(?:\s*;.*)?/#) != nil { return true }
        guard type.firstMatch(of: #/(?i)^application/ld\+json\s*;/#) != nil,
            let match = type.firstMatch(of: #/(?i);\s*profile\s*=\s*(?:"([^"]+)"|([^;\s]+))/#)
        else { return false }
        return [match.output.1, match.output.2].contains { $0.map(String.init) == Fediverse.activityStreams }
    }

    private func webfingerActor(_ url: URL) async throws -> URL? {
        let record = try await http.getJSON(url, accept: Fediverse.webfingerAccept)
        return record["links"].list.filter(Self.isActorLink).compactMap { httpsURL($0["href"].string) }.first
    }

    private func webfingerURL(_ account: ParsedHandle) -> URL? {
        guard var components = URLComponents(string: "\(account.origin)/.well-known/webfinger") else { return nil }
        components.queryItems = [URLQueryItem(name: "resource", value: "acct:\(account.handle)")]
        return components.url
    }

    /// The profile address a handle names, by WebFinger on the handle's own server.
    func actorForHandle(_ account: ParsedHandle) async throws -> String {
        guard let url = webfingerURL(account), let actor = try? await webfingerActor(url) else {
            throw Problem(
                title: "Can’t find \(account.handle)",
                message: "Check the spelling, or use a link to the profile."
            )
        }
        return actor.absoluteString
    }

    /// Reads the actor document. Servers that require signed requests refuse it with 401 or 403; when
    /// `allowRefused` is set that is not fatal: the address is still the actor's ID, but its document
    /// stays unread (`document` is `nil`) and only a backend that doesn't need it can go on.
    func fetchActor(_ url: URL, allowRefused: Bool = false) async throws -> (document: JSON?, id: URL) {
        var detail = "The profile ID is on a different server than the address."
        do {
            let actor = try await http.getJSON(url, accept: Fediverse.actorAccept)
            if let id = httpsURL(actor["id"].string), id.origin == url.origin { return (actor, id) }
        } catch let problem as Problem {
            detail = problem.detail ?? problem.message
            if allowRefused, detail == "HTTP 401" || detail == "HTTP 403" { return (nil, url) }
        }
        throw Problem(
            title: "Couldn’t read your profile",
            message: "Your server returned no matching profile.",
            steps: "Enter the canonical HTTPS profile URL.",
            detail: detail
        )
    }

    private func sameURL(_ a: String?, _ b: String?) -> Bool {
        guard let a = httpsURL(a) else { return false }
        return a == httpsURL(b)
    }

    /// Reads the server's OAuth metadata and returns the authorization and token addresses, all on the
    /// account's own origin. `named` are the addresses the actor itself names: when it names both, they are
    /// used, and metadata that names others belongs to another authorization server on the same site and is
    /// ignored. `fallback` names addresses to use when neither says. The metadata used comes back too.
    func oauthEndpoints(
        origin: String,
        named: (authorize: String?, token: String?) = (nil, nil),
        fallback: (authorize: String?, token: String?) = (nil, nil),
        apiOff: @Sendable (String) -> Problem
    ) async throws -> (endpoints: OAuthEndpoints, metadata: JSON?) {
        var metadata: JSON? = nil
        if let url = URL(string: "\(origin)/.well-known/oauth-authorization-server") {
            metadata = try? await http.getJSON(url)
        }
        if let authorize = named.authorize, let token = named.token,
            !(sameURL(metadata?["authorization_endpoint"].string, authorize)
                && sameURL(metadata?["token_endpoint"].string, token))
        {
            metadata = nil
        }
        let advertisedIssuer = metadata?["issuer"]
        if let advertisedIssuer, !advertisedIssuer.isNull {
            let issuer = homeEndpoint(advertisedIssuer.string, origin: origin)
            if issuer == nil || issuer?.query != nil {
                throw Problem.mismatch(
                    "The OAuth issuer isn’t your account’s address.",
                    detail: "Issuer: \(String((advertisedIssuer.string ?? "?").prefix(200)))"
                )
            }
        }
        let authorizeText = metadata?["authorization_endpoint"].string ?? named.authorize ?? fallback.authorize
        let tokenText = metadata?["token_endpoint"].string ?? named.token ?? fallback.token
        guard let authorizeText, let tokenText else {
            throw apiOff("No authorization or token endpoint is advertised.")
        }
        guard let authorize = homeEndpoint(authorizeText, origin: origin),
            let token = homeEndpoint(tokenText, origin: origin)
        else {
            throw Problem.mismatch(
                "The addresses for connecting are on a different site.",
                detail: "Authorization and token endpoints must use the account’s HTTPS origin."
            )
        }
        return (
            OAuthEndpoints(
                authorize: authorize,
                token: token,
                issuer: advertisedIssuer?.string ?? origin,
                requireIssuer: metadata?["authorization_response_iss_parameter_supported"].bool == true
            ),
            metadata
        )
    }

    /// True when the server's OAuth metadata says it takes client metadata documents as client IDs, which
    /// the ActivityPub API asks for and Mastodon doesn't. Any failure is a no.
    func advertisesClientMetadata(origin: String) async -> Bool {
        guard let url = URL(string: "\(origin)/.well-known/oauth-authorization-server"),
            let metadata = try? await http.getJSON(url)
        else { return false }
        return metadata["client_id_metadata_document_supported"].bool == true
    }

    /// A server named by itself stands in for the profile: the account is whoever signs in at the server.
    static func findInstance(origin: String) -> ServerFound? {
        guard let id = URL(string: origin) else { return nil }
        return ServerFound(document: nil, id: id, profile: id, lookup: nil, serverOnly: true)
    }

    /// Finds the profile for a handle or profile link. With `profileLinkOnly` a handle is refused.
    func findActor(_ value: String, profileLinkOnly: Bool = false) async throws -> ServerFound {
        var profile = httpsURL(value)
        var lookup: URL?
        if profile == nil {
            guard let account = parseHandle(value), !profileLinkOnly else {
                throw Problem(
                    title: "Check the account",
                    message: profileLinkOnly
                        ? "Enter a link that starts with https://."
                        : "Enter your server, like example.com, or your full address, like @you@example.com."
                )
            }
            lookup = webfingerURL(account)
            if let lookup { profile = try? await webfingerActor(lookup) }
            guard profile != nil else {
                throw Problem(
                    title: "Can’t find \(account.handle)",
                    message: "Check the spelling, or use a profile link."
                )
            }
        }
        guard let profile else { throw Problem(title: "Check the account", message: "Use a profile link.") }
        // An address WebFinger vouched for may be a server that refuses unsigned reads of it.
        let (document, id) = try await fetchActor(profile, allowRefused: lookup != nil)
        return ServerFound(document: document, id: id, profile: profile, lookup: lookup, serverOnly: false)
    }
}
