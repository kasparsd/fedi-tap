import Foundation

private func whole(_ value: JSON, max: Int) -> Int? {
    guard let number = value.int, number > 0, number <= max else { return nil }
    return number
}

extension MastodonBackend {
    /// What a server limits in a post, from its instance record (Mastodon, GoToSocial, Pleroma and Akkoma
    /// all publish some of it): characters, the length a link counts as, images, the size of one and which
    /// kinds. Only what the server states is kept, and `nil` when it states nothing usable.
    static func limits(from instance: JSON?) -> Account.Limits? {
        guard let instance else { return nil }
        let statuses = instance["configuration"]["statuses"]
        let media = instance["configuration"]["media_attachments"]
        let kinds = (media["supported_mime_types"].array ?? [])
            .compactMap(\.string)
            .filter { $0.wholeMatch(of: #/image/[A-Za-z0-9_.+-]+/#) != nil }
            .prefix(50)
        let limits = Account.Limits(
            characters: whole(statuses["max_characters"].isNull ? instance["max_toot_chars"] : statuses["max_characters"], max: 100_000),
            urlLength: whole(statuses["characters_reserved_per_url"], max: 1000),
            images: whole(
                statuses["max_media_attachments"].isNull ? instance["max_media_attachments"] : statuses["max_media_attachments"],
                max: 20
            ),
            imageBytes: whole(media["image_size_limit"], max: 1_000_000_000),
            mimeTypes: kinds.isEmpty ? nil : Array(kinds)
        )
        return limits == Account.Limits() ? nil : limits
    }

    /// Reads a server's limits from its public instance record (v2, then v1). It never fails: a server that
    /// states none, or doesn't answer, gives `nil` and the app simply doesn't count.
    func readLimits(origin: String) async -> Account.Limits? {
        for path in ["/api/v2/instance", "/api/v1/instance"] {
            guard let url = URL(string: origin + path),
                let response = try? await http.sendChecked(HTTPRequest(url: url, headers: ["Accept": "application/json"], timeout: 10)),
                response.isOK, httpsURL(response.url)?.origin == origin,
                let limits = Self.limits(from: response.json(limit: 500_000))
            else { continue }
            return limits
        }
        return nil
    }

    /// Asks whether a Mastodon-compatible API answers on this origin. Anything but a clear yes is a no: the
    /// probe is small, time-limited and must stay on the same origin.
    func probe(origin: String) async -> Bool {
        guard let url = URL(string: origin + "/api/v1/instance"),
            let response = try? await http.sendChecked(HTTPRequest(url: url, headers: ["Accept": "application/json"])),
            response.isOK, httpsURL(response.url)?.origin == origin,
            let instance = response.json(limit: 500_000)
        else { return false }
        return instance["version"].string != nil
    }
}
