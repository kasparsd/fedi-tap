import Foundation

extension ActivityPubBackend {
    /// Reads a post or profile straight from its own server, with no account, for the preview before sign-in.
    func previewTarget(_ link: URL) async throws -> Target {
        let http = self.http
        return try await ObjectReader { id in
            guard let url = URL(string: id) else { throw Problem.linkNotFound(id) }
            do {
                return try await http.sendChecked(HTTPRequest(url: url, headers: ["Accept": Fediverse.publicAccept]))
            } catch let error as HTTPError {
                throw Problem.networkProblem(error)
            }
        }.open(link.absoluteString)
    }

    /// The ActivityPub object a web page names for itself: `<link rel="alternate" type="application/activity+json">`
    /// in its head, as the WordPress ActivityPub plugin and Mastodon's own pages write it. Resolved against
    /// the page's address, and `nil` when the page names none.
    func alternate(of link: URL) async -> URL? {
        guard let read = await readPage(link, http: http) else { return nil }
        return PageLinks.alternate(in: read.tags, page: read.page)
    }

    /// Opens a link as ActivityPub: asked for it directly, and when the page answers as a web page, through
    /// the object it names for itself, and failing that the author the page credits with `fediverse:creator`.
    /// The first failure is the one reported when none of them works.
    func previewLinked(_ link: URL) async throws -> Target {
        do {
            return try await previewTarget(link)
        } catch {
            guard let read = await readPage(link, http: http) else { throw error }
            if let alternate = PageLinks.alternate(in: read.tags, page: read.page), alternate != link {
                if let target = try? await previewTarget(alternate) { return target }
            }
            for creator in PageLinks.creators(in: read.tags) {
                if let target = await creatorProfile(creator, page: read.page) { return target }
            }
            throw error
        }
    }

    /// The profile a page credits as its author, opened by its handle, with the page as its link.
    private func creatorProfile(_ creator: ParsedHandle, page: URL) async -> Target? {
        guard let actor = try? await discovery.actorForHandle(creator), let url = URL(string: actor),
            var target = try? await previewTarget(url)
        else { return nil }
        target.link = page
        return target
    }
}

/// What a page's head says about its ActivityPub identity.
enum PageLinks {
    /// The ActivityPub object a page names with `rel="alternate"`.
    static func alternate(in tags: [HeadTag], page: URL) -> URL? {
        let tag = tags.first { tag in
            tag.hasRel("alternate")
                && (tag["type"] ?? "").firstMatch(of: #/(?i)^application/(?:activity\+json|ld\+json)/#) != nil
                && !(tag["href"] ?? "").isEmpty
        }
        return tag.flatMap { $0["href"] }.flatMap { URL(string: $0, relativeTo: page)?.absoluteURL }
    }

    /// The accounts a page credits as its authors: `<meta name="fediverse:creator" content="@user@host">`,
    /// as Mastodon's author attribution writes it. Anything that isn't a handle is ignored.
    static func creators(in tags: [HeadTag]) -> [ParsedHandle] {
        var seen = Set<String>()
        return tags.compactMap { tag -> ParsedHandle? in
            guard tag.tag == "meta", (tag["name"] ?? "").lowercased() == "fediverse:creator",
                let handle = parseHandle(tag["content"]?.trimmed), seen.insert(handle.handle).inserted
            else { return nil }
            return handle
        }
    }
}
