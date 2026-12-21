import Foundation

private func lives(_ origin: String, _ urls: String?...) -> Bool {
    urls.contains { httpsURL($0)?.origin == origin }
}

/// `user@host` for an account: the server leaves the host off accounts of its own.
private func fullAcct(_ account: JSON, home: String) -> String {
    let acct = account["acct"].string ?? ""
    if acct.contains("@") { return acct }
    return "\(acct)@\(home.split(separator: "@").last.map(String.init) ?? home)"
}

extension MastodonBackend {
    /// Opens a post or profile by searching for its address on the account's server.
    public func resolve(_ link: URL, session: AccountSession) async throws -> Target {
        let url = link.absoluteString
        let query = formEncode([("q", url), ("resolve", "true"), ("limit", "1")])
        let response = try await api.call(session, "/api/v2/search?\(String(decoding: query, as: UTF8.self))")
        guard response.isOK else {
            throw Problem(
                title: "Couldn’t open this link",
                message: "Your server couldn’t load it.",
                steps: "Try again in a moment. If it keeps happening, the post may not be available to your server.",
                detail: "HTTP \(response.status)"
            )
        }
        let result = response.json() ?? .null
        let status = result["statuses"][0]
        let profile = status.isNull ? result["accounts"][0] : JSON.null
        let object = status.isNull ? profile : status
        guard !object.isNull else {
            throw Problem.linkNotFound(url, detail: "The search returned no post or profile.")
        }
        let isStatus = !status.isNull
        let author = isStatus ? status["account"] : profile
        let authorID = httpsURL(author["uri"].string)?.absoluteString
        let idURL = httpsURL(isStatus ? status["uri"].string : author["uri"].string)
        guard let idURL, let objectID = object["id"].string, let authorID, let accountID = author["id"].string else {
            throw Problem(
                title: "This isn’t a post or profile",
                message: "No post or profile came back.",
                detail: "The response had no HTTPS id or author."
            )
        }
        // The object must live at the link that was opened, as with ActivityPub.
        guard lives(link.origin, idURL.absoluteString, object["url"].string) else {
            throw Problem(
                title: "This link doesn’t match",
                message: "Your server returned something from a different address.",
                detail: "Opened \(link.origin), received \(idURL.origin)"
            )
        }
        let acct = fullAcct(author, home: session.account.handle)
        var extras = ["accountId": accountID]
        if isStatus { extras["statusId"] = objectID }
        let page = httpsURL(object["url"].string).flatMap { page in
            page.origin == idURL.origin || page.origin == link.origin ? page : nil
        }
        return Target(
            id: idURL.absoluteString,
            link: page ?? idURL,
            outbox: accountID,
            author: authorID,
            mention: "@\(acct)",
            isActor: !isStatus,
            handle: "@\(acct)",
            name: [plainText(html: author["display_name"].string, limit: 100), plainText(html: author["username"].string, limit: 100)]
                .first { !$0.isEmpty } ?? "@\(acct)",
            excerpt: plainText(
                html: isStatus
                    ? ActivityStreams.firstText(status["content"], status["spoiler_text"])
                    : profile["note"].string,
                limit: 600
            ),
            date: isStatus ? shortDate(status["created_at"].string) : "",
            // JS differs: `actions.js` gives every object `visibility: "public"` unless the status names one, a
            // profile included. Here a profile has none (`nil`), because it has no audience, and `Intents`
            // and the reply rules already look at `isActor` first. A status that names no known visibility
            // is still `.public`, as in JS.
            visibility: isStatus ? (status["visibility"].string.flatMap(Visibility.init(rawValue:)) ?? .public) : nil,
            extras: extras
        )
    }

    private static let pageSize = 20

    /// One page of the author's own posts, newest first, as text. `cursor` is the last id seen.
    public func outbox(of target: Target, cursor: String?, session: AccountSession) async throws -> OutboxPage {
        var fields = [("limit", String(Self.pageSize)), ("exclude_reblogs", "true")]
        if let cursor { fields.append(("max_id", cursor)) }
        let query = String(decoding: formEncode(fields), as: UTF8.self)
        let accountID = target.outbox ?? target.extras["accountId"] ?? ""
        let response = try await api.call(session, "/api/v1/accounts/\(encode(accountID))/statuses?\(query)")
        guard response.isOK, let list = response.json()?.array else {
            throw Problem(
                title: "Couldn’t load the posts",
                message: "Your server couldn’t list them.",
                steps: "Try again in a moment.",
                detail: "HTTP \(response.status)"
            )
        }
        let items = list.compactMap { status -> OutboxItem? in
            guard let id = httpsURL(status["uri"].string)?.absoluteString else { return nil }
            let excerpt = plainText(html: ActivityStreams.firstText(status["content"], status["spoiler_text"]), limit: 280)
            guard !excerpt.isEmpty else { return nil }
            return OutboxItem(id: id, excerpt: excerpt, date: shortDate(status["created_at"].string))
        }
        let last = list.last?["id"].string
        return OutboxPage(items: items, next: list.count >= Self.pageSize ? last : nil)
    }

    func encode(_ id: String) -> String { Intents.encode(id) }

    /// Mastodon takes plain text and uses mentions to reach the author of a restricted reply.
    public func composeText(_ text: String, reply: Target?, visibility: Visibility?) -> String {
        let body = text.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n").trimmed
        let effective = visibility ?? reply?.visibility
        guard let reply, reply.author != nil, !reply.mention.isEmpty, effective == .private || effective == .direct else {
            return body
        }
        if hasMention(body, handle: reply.mention) { return body }
        return body.isEmpty ? reply.mention : "\(reply.mention) \(body)"
    }

    /// Sends like, repost, bookmark or follow. The result says what undoing it needs.
    public func act(_ action: Action, on target: Target, session: AccountSession) async throws -> ActionResult {
        if action == .follow {
            guard target.author != nil, let accountID = target.extras["accountId"] else {
                throw Problem(title: "Can’t Follow", message: "The author couldn’t be verified, so there is no one to follow.")
            }
            try await api.post(session, "/api/v1/accounts/\(encode(accountID))/follow")
            return ActionResult(action: action, undoable: true, details: ["accountId": .string(accountID)])
        }
        if target.isActor {
            throw Problem(title: "Can’t Do That", message: "Only Follow is available for a profile.")
        }
        let path: String
        switch action {
        case .like: path = "favourite"
        case .repost: path = "reblog"
        case .bookmark: path = "bookmark"
        default: throw Problem(title: "Can’t Do That", message: "This action isn’t available here.")
        }
        guard let statusID = target.extras["statusId"] else {
            throw Problem(title: "Can’t Do That", message: "This post has no status on your server.")
        }
        try await api.post(session, "/api/v1/statuses/\(encode(statusID))/\(path)")
        return ActionResult(action: action, undoable: true, details: ["statusId": .string(statusID)])
    }

    /// Undoes what `act` returned.
    public func undo(_ result: ActionResult, session: AccountSession) async throws {
        let path: String?
        switch result.action {
        case .like: path = result.details["statusId"].string.map { "/api/v1/statuses/\(encode($0))/unfavourite" }
        case .repost: path = result.details["statusId"].string.map { "/api/v1/statuses/\(encode($0))/unreblog" }
        case .bookmark: path = result.details["statusId"].string.map { "/api/v1/statuses/\(encode($0))/unbookmark" }
        case .follow: path = result.details["accountId"].string.map { "/api/v1/accounts/\(encode($0))/unfollow" }
        case .reply, .post: path = nil
        }
        guard let path else { throw Problem(title: "Can’t Undo", message: "This can’t be undone.") }
        try await api.post(session, path)
    }
}
