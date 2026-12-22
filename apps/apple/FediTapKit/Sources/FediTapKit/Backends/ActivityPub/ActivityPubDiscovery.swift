import Foundation

/// True when the profile advertises the ActivityPub client-to-server API.
func hasClientApi(_ actor: JSON?) -> Bool {
    let endpoints = actor?["endpoints"]
    return ["proxyUrl", "oauthAuthorizationEndpoint", "oauthTokenEndpoint"].contains {
        endpoints?[$0].string?.isEmpty == false
    }
}

/// The outbox, proxy and followers addresses an account needs, all on its own origin.
struct ActorSettings: Sendable, Hashable {
    var outbox: String
    var proxy: String
    var followers: String
}

func actorSettings(_ actor: JSON, origin: String) throws -> ActorSettings {
    let wanted: [(key: String, field: String, value: String?)] = [
        ("outbox", "outbox", httpsURL(actor["outbox"].string)?.absoluteString),
        ("proxy", "proxyUrl", httpsURL(actor["endpoints"]["proxyUrl"].string)?.absoluteString),
        ("followers", "followers", httpsURL(actor["followers"].string)?.absoluteString),
    ]
    for item in wanted where item.value == nil {
        throw Problem.apiOff(
            "The profile has no HTTPS \(item.field).",
            steps: "Ask the site administrator to check the ActivityPub API. On WordPress, turn on Settings › ActivityPub › Advanced › ActivityPub API."
        )
    }
    let settings = ActorSettings(
        outbox: wanted[0].value ?? "",
        proxy: wanted[1].value ?? "",
        followers: wanted[2].value ?? ""
    )
    guard homeEndpoint(settings.outbox, origin: origin) != nil,
        homeEndpoint(settings.proxy, origin: origin) != nil
    else {
        throw Problem.mismatch(
            "The outbox and proxy addresses are on a different site.",
            detail: "The outbox and proxy must use the account’s HTTPS origin."
        )
    }
    return settings
}
