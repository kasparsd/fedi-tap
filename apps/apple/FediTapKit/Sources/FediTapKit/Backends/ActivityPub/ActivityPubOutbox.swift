import Foundation

extension ActivityPubBackend {
    private func outboxProblem(_ detail: String) -> Problem {
        Problem(
            title: "Couldn’t load the posts",
            message: "Your server couldn’t read this outbox.",
            steps: "Try again in a moment. Some servers don’t share a list of posts.",
            detail: detail
        )
    }

    private func readCollection(_ address: String, session: AccountSession) async throws -> JSON {
        let response = try await client.proxy(address, session: session)
        guard response.isOK else { throw outboxProblem("HTTP \(response.status)") }
        guard let collection = response.json(), collection.object != nil else {
            throw outboxProblem("Not a collection.")
        }
        return collection
    }

    /// A post an outbox lists, as text only: nothing in it is shown as a link. Anything else is skipped.
    private func outboxItem(_ entry: JSON) -> OutboxItem? {
        let object = entry["type"].string == "Create" ? entry["object"] : entry
        guard object.object != nil, let id = httpsURL(object["id"].string)?.absoluteString else { return nil }
        let excerpt = plainText(
            html: ActivityStreams.firstText(object["content"], object["summary"], object["name"]),
            limit: 280
        )
        guard !excerpt.isEmpty else { return nil }
        let name = plainText(html: object["name"].string, limit: 120)
        return OutboxItem(
            id: id,
            name: name == excerpt ? "" : name,
            excerpt: excerpt,
            date: shortDate(object["published"].string)
        )
    }

    /// One page of the author's outbox, read through the account's proxy. The collection may hold its items
    /// or point at a first page; every address stays on the author's own origin.
    func listOutbox(of target: Target, cursor: String?, session: AccountSession) async throws -> OutboxPage {
        guard let author = target.author, let origin = URL(string: author)?.origin else {
            throw outboxProblem("The author couldn’t be verified.")
        }
        func home(_ value: JSON) -> String? {
            homeEndpoint(ActivityStreams.id(value), origin: origin)?.absoluteString
        }
        var page: JSON
        if let cursor {
            guard let address = home(.string(cursor)) else {
                throw outboxProblem("The next page is on a different site.")
            }
            page = try await readCollection(address, session: session)
        } else {
            guard let outbox = target.outbox else { throw outboxProblem("The author has no outbox.") }
            page = try await readCollection(outbox, session: session)
            if page["orderedItems"].array == nil {
                if page["first"]["orderedItems"].array != nil {
                    page = page["first"]
                } else if let first = home(page["first"]) {
                    page = try await readCollection(first, session: session)
                } else {
                    page = .null
                }
            }
        }
        let entries = page["orderedItems"].array ?? []
        return OutboxPage(items: entries.compactMap(outboxItem), next: home(page["next"]))
    }
}
