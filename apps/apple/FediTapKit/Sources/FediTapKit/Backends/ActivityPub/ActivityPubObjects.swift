import Foundation

/// ActivityStreams helpers: reading what an object says about itself, tolerant of every shape it may take.
enum ActivityStreams {
    /// An address from a string or an object with an `id`.
    static func id(_ value: JSON) -> String? {
        httpsURL(value.string ?? value["id"].string)?.absoluteString
    }

    /// The first non-empty text among values (JavaScript's `||`).
    static func firstText(_ values: JSON...) -> String? {
        values.compactMap(\.string).first { !$0.isEmpty }
    }

    private static let publicNames: Set<String> = [Fediverse.publicAudience, "as:Public", "Public"]

    /// Who can see a post, in the words a Mastodon status uses, from its own addressing: `public`,
    /// `unlisted`, `private` (followers only) or `direct`. `nil` when the post names no recipients at all,
    /// because then nothing says how far a reply may reach.
    static func audience(of object: JSON, followers: String?) -> Visibility? {
        let to = object["to"].list.filter { !$0.isNull && $0.string != "" }
        let cc = object["cc"].list.filter { !$0.isNull && $0.string != "" }
        if to.count + cc.count == 0 { return nil }
        func isPublic(_ value: JSON) -> Bool {
            publicNames.contains(value.string ?? value["id"].string ?? "")
        }
        if to.contains(where: isPublic) { return .public }
        if cc.contains(where: isPublic) { return .unlisted }
        let names = (to + cc).compactMap(id)
        if let followers, names.contains(followers) { return .private }
        return .direct
    }

    private static func linkURLs(_ value: JSON) -> [URL?] {
        value.list.map { httpsURL($0.string ?? $0["href"].string) }
    }

    /// The origins of a `url` property.
    static func linkOrigins(_ value: JSON) -> [String?] {
        linkURLs(value).map { $0?.origin }
    }

    /// The page a person reads the post or profile on: its `url`, when that is on the object's own server
    /// or the one that was opened (a post may claim any address, so no other is offered).
    static func pageLink(_ object: JSON, id: URL, requested: URL) -> URL? {
        linkURLs(object["url"]).compactMap { $0 }.first { $0.origin == id.origin || $0.origin == requested.origin }
    }

    /// The `@user@host` that names an author in a mention: from the actor when it has one, else from the
    /// author's address (last path segment and host).
    static func mention(handle: String, authorID: String) -> String {
        if handle.hasPrefix("@") { return handle }
        let url = URL(string: authorID)
        let host = url?.host ?? ""
        var name = url?.path.split(separator: "/").last.map(String.init) ?? ""
        if name.hasPrefix("@") { name.removeFirst() }
        if name.isEmpty { name = host }
        return "@\(name)@\(host)"
    }

    static func actorHandle(_ actor: JSON?, id: String) -> String {
        let host = URL(string: id)?.host ?? id
        let known = parseHandle(actor?["webfinger"].string)
            ?? parseHandle("\(actor?["preferredUsername"].string ?? "")@\(host)")
        return known.map { "@\($0.handle)" } ?? host
    }

    static func isActor(_ object: JSON) -> Bool {
        object["type"].list.contains { Fediverse.actorTypes.contains($0.string ?? "") }
    }
}

/// Reads an ActivityPub post or profile into a `Target`. The request is made by the caller: through the
/// account's proxy when signed in, straight to the server when not.
struct ObjectReader: Sendable {
    /// Fetches an address as ActivityPub.
    let request: @Sendable (String) async throws -> HTTPResponse

    /// Returns the author's actor only when it proves who it is: its own id must equal the id the post
    /// names. A session that ended is not hidden; any other failure just means "unverified".
    private func fetchAuthor(_ id: String) async throws -> JSON? {
        do {
            let response = try await request(id)
            guard response.isOK, let actor = response.json() else { return nil }
            return ActivityStreams.id(actor) == id && ActivityStreams.isActor(actor) ? actor : nil
        } catch let problem as Problem where problem.sessionEnded {
            throw problem
        } catch {
            return nil
        }
    }

    /// Opens a post or profile and checks it is what was asked for.
    func open(_ target: String) async throws -> Target {
        guard let requested = URL(string: target) else { throw Problem.linkNotFound(target) }
        let response = try await request(target)
        guard response.isOK else {
            if response.status == 404 || response.status == 410 {
                throw Problem.linkNotFound(target, detail: "HTTP \(response.status)")
            }
            throw Problem(
                title: "Couldn’t open this link",
                message: "Your server couldn’t load it.",
                steps: "Try again in a moment. If it keeps happening, the post may not be available to your server.",
                detail: "HTTP \(response.status)"
            )
        }
        let object = response.json() ?? .null
        let idURL = httpsURL(object["id"].string)
        let isActor = ActivityStreams.isActor(object)
        let kind = object["type"].list.compactMap(\.string).first { !$0.isEmpty }
        // Not an object with an id and a type, as a web page or a plain API answer is: not Fediverse data.
        guard let idURL, let kind else {
            throw Problem.notFediverse(target, detail: "The response had no HTTPS id or ActivityStreams type.")
        }
        let id = idURL.absoluteString
        let claimed = isActor ? id : object["attributedTo"].list.compactMap(ActivityStreams.id).first
        guard let claimed else { throw Problem.otherKind(target, kind: kind) }
        // The object must live at the link that was opened. A proxy may resolve an alias address, but then
        // the object has to name that address itself.
        if idURL.origin != requested.origin
            && !ActivityStreams.linkOrigins(object["url"]).contains(requested.origin)
        {
            throw Problem(
                title: "This link doesn’t match",
                message: "Your server returned something from a different address.",
                detail: "Opened \(requested.origin), received \(idURL.origin)"
            )
        }
        let actor = isActor ? object : try await fetchAuthor(claimed)
        let verified = actor != nil
        let host = idURL.host ?? ""
        let handle = verified ? ActivityStreams.actorHandle(actor, id: claimed) : host
        let claimedOrigin = URL(string: claimed)?.origin ?? ""
        return Target(
            id: id,
            link: ActivityStreams.pageLink(object, id: idURL, requested: requested) ?? idURL,
            // Where the author's posts are listed, on the author's own server.
            outbox: verified ? homeEndpoint(actor.flatMap { ActivityStreams.id($0["outbox"]) }, origin: claimedOrigin)?.absoluteString : nil,
            author: verified ? claimed : nil,
            mention: verified ? ActivityStreams.mention(handle: handle, authorID: claimed) : "",
            isActor: isActor,
            handle: handle,
            name: verified
                ? (nonEmpty(plainText(html: actor?["name"].string, limit: 100))
                    ?? nonEmpty(plainText(html: actor?["preferredUsername"].string, limit: 100)) ?? handle)
                : "",
            excerpt: plainText(
                html: isActor
                    ? object["summary"].string
                    : ActivityStreams.firstText(object["content"], object["summary"], object["name"]),
                limit: 600
            ),
            date: shortDate(object["published"].string),
            visibility: isActor ? nil : ActivityStreams.audience(of: object, followers: actor.flatMap { ActivityStreams.id($0["followers"]) })
        )
    }

    private func nonEmpty(_ text: String) -> String? { text.isEmpty ? nil : text }
}
