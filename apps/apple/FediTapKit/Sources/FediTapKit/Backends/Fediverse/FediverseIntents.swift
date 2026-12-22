import Foundation

/// What a person's own server can open for them, by FEP-3b86 link relation. Each intent names the
/// placeholder its template fills with the post or profile address. The legacy OStatus subscribe link
/// (`{uri}`) is the older form of "Object": it opens whatever address it is given.
enum Intents {
    static let fep = "https://w3id.org/fep/3b86/"
    static let subscribe = "http://ostatus.org/schema/1.0/subscribe"

    /// Intent names with their link relations and placeholders, in button order.
    static let all: [(name: String, rels: [String], placeholder: String)] = [
        ("reply", ["\(fep)Create"], "{inReplyTo}"),
        ("like", ["\(fep)Like"], "{object}"),
        ("repost", ["\(fep)Announce"], "{object}"),
        ("follow", ["\(fep)Follow"], "{object}"),
        ("open", ["\(fep)Object", subscribe], "{object}"),
    ]

    static func placeholder(rel: String, intent: String) -> String {
        rel == subscribe ? "{uri}" : (all.first { $0.name == intent }?.placeholder ?? "{object}")
    }

    /// JavaScript's `encodeURIComponent`.
    static func encode(_ text: String) -> String {
        let allowed = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.!~*'()")
        return text.addingPercentEncoding(withAllowedCharacters: allowed) ?? text
    }

    /// Fills a template with an address, or returns `nil` when it isn't a sound link on `origin`: the
    /// placeholder once and no other placeholder.
    static func fill(_ template: String?, placeholder: String, origin: String, address: String) -> String? {
        guard let template else { return nil }
        let parts = template.components(separatedBy: placeholder)
        guard parts.count == 2, !parts.contains(where: { $0.contains("{") || $0.contains("}") }) else {
            return nil
        }
        return homeEndpoint(parts.joined(separator: encode(address)), origin: origin)?.absoluteString
    }

    /// The link templates the person's own server publishes for opening a reply, like, repost, follow or the
    /// post itself on that server, by intent: `[:]` when it publishes none, `nil` when it couldn't be asked.
    /// Best effort: the account works without them.
    static func find(handle: String, origin: String, http: any HTTPClient) async -> [String: Account.Intent]? {
        guard var components = URLComponents(string: "\(origin)/.well-known/webfinger") else { return nil }
        components.queryItems = [URLQueryItem(name: "resource", value: "acct:\(handle)")]
        guard let url = components.url,
            let record = try? await http.getJSON(url, accept: Fediverse.webfingerAccept)
        else { return nil }
        let links = record["links"].list
        var found: [String: Account.Intent] = [:]
        for (name, rels, _) in all {
            for rel in rels {
                let link = links.first { candidate in
                    candidate["rel"].string == rel
                        && fill(candidate["template"].string, placeholder: placeholder(rel: rel, intent: name),
                            origin: origin, address: "https://example.com/") != nil
                }
                if let template = link?["template"].string {
                    found[name] = Account.Intent(rel: rel, template: template)
                    break
                }
            }
        }
        return found
    }

    /// The address that opens `intent` for `address` on the account's own server, or `nil`.
    static func link(account: Account, intent: String, address: String) -> String? {
        guard let origin = httpsURL(account.id)?.origin, httpsURL(address) != nil,
            let saved = account.intents?[intent]
        else { return nil }
        return fill(saved.template, placeholder: placeholder(rel: saved.rel, intent: intent), origin: origin, address: address)
    }

    /// Whether a post may be reposted: only one everyone can see (public or unlisted). A repost of a
    /// followers-only or direct post would show it to people it wasn't meant for; a post that doesn't say
    /// who can see it is treated the same.
    static func repostable(_ target: Target?) -> Bool {
        guard let target, !target.isActor else { return false }
        return target.visibility == .public || target.visibility == .unlisted
    }

    /// The actions the account's server advertises, before any post is loaded.
    static func advertised(_ account: Account?) -> [String] {
        all.map(\.name).filter { account?.intents?[$0] != nil }
    }

    /// The actions the person's own server can open for the loaded post or profile, as `(intent, href)` in
    /// button order. A post offers all five (Follow goes to its verified author, and Repost only when the
    /// post may be reposted); a profile only Follow and Open.
    static func actions(account: Account?, target: Target?) -> [(intent: String, href: String)] {
        guard let account, let target else { return [] }
        return all.map(\.name).compactMap { intent in
            if intent == "repost" && !repostable(target) { return nil }
            let address: String?
            if target.isActor {
                address = (intent == "follow" || intent == "open") ? target.id : nil
            } else {
                address = intent == "follow" ? target.author : target.id
            }
            guard let address, let href = link(account: account, intent: intent, address: address) else { return nil }
            return (intent, href)
        }
    }
}
