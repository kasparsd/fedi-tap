import Foundation

/// Requests through an account's ActivityPub client API: its proxy to read, its outbox to write.
struct ActivityPubClient: Sendable {
    let http: any HTTPClient

    private func post(
        session: AccountSession,
        endpoint: URL,
        body: Data,
        contentType: String?,
        timeout: TimeInterval = 20
    ) async throws -> HTTPResponse {
        var headers = [
            "Authorization": "Bearer \(await session.token)",
            "Accept": Fediverse.actorAccept,
        ]
        headers["Content-Type"] = contentType
        let account = session.account
        do {
            return try await http.sendChecked(
                HTTPRequest(
                    url: endpoint,
                    method: "POST",
                    headers: headers,
                    body: body,
                    timeout: timeout,
                    followsRedirects: false
                )
            )
        } catch let error as HTTPError {
            throw Problem.networkProblem(error, sent: endpoint.absoluteString == account.details["outbox"])
        }
    }

    /// Fetches an address as ActivityPub through the account's proxy, renewing the token once on a 401.
    func proxy(_ id: String, session: AccountSession) async throws -> HTTPResponse {
        guard let proxy = session.account.details["proxy"].flatMap(URL.init(string:)) else {
            throw Problem.apiOff("The account has no proxy address.")
        }
        let body = formEncode([("id", id)])
        let first = try await post(session: session, endpoint: proxy, body: body, contentType: formContentType)
        guard first.status == 401 else { return first }
        try await session.renew()
        return try await post(session: session, endpoint: proxy, body: body, contentType: formContentType)
    }

    /// Sends an activity through the outbox, renewing the token once on a 401. Returns the new activity's
    /// ID, or `nil` when the server didn't say it.
    func send(_ activity: JSON, session: AccountSession) async throws -> String? {
        let account = session.account
        guard let outboxText = account.details["outbox"], let outbox = URL(string: outboxText) else {
            throw Problem.apiOff("The account has no outbox address.")
        }
        // Some servers don't fill the actor in from the token.
        var members = activity.object ?? [:]
        members["actor"] = .string(account.id)
        let body = JSON.object(members).data()
        let send = { () async throws -> HTTPResponse in
            do {
                return try await post(session: session, endpoint: outbox, body: body, contentType: Fediverse.activityType)
            } catch let problem as Problem {
                // A timeout or dropped connection says nothing about whether the server got the request.
                throw Problem.uncertain(problem.detail)
            }
        }
        var response = try await send()
        if response.status == 401 {
            try await session.renew()
            response = try await send()
        }
        if response.status == 401 { throw Problem.refused() }
        if response.status >= 500 || response.status == 408 { throw Problem.uncertain("HTTP \(response.status)") }
        guard response.isOK else {
            throw Problem(
                .rejected,
                title: "Your server rejected it",
                message: "Your server rejected it.",
                steps: "Try again in a moment.",
                detail: "HTTP \(response.status)"
            )
        }
        return createdID(response, outbox: outbox, type: activity["type"].string)
    }

    /// The new activity's ID, on the outbox's origin, or `nil`. `Location` names it; the answer may carry
    /// the stored activity instead, which counts only when it has the type that was sent.
    private func createdID(_ response: HTTPResponse, outbox: URL, type: String?) -> String? {
        func own(_ value: String?) -> String? {
            guard let url = httpsURL(value), url.origin == outbox.origin, url.fragment == nil else { return nil }
            return url.absoluteString
        }
        if let located = own(response.header("location")) { return located }
        // The activity was accepted: an answer that can't be read only costs the ID.
        guard let stored = response.json(), stored["type"].string == type else { return nil }
        return own(stored["id"].string)
    }
}
