import Foundation
import Testing

@testable import FediTapKit

@Suite("Mastodon backend")
struct MastodonTests {
    let stub = StubHTTPClient()
    var backend: MastodonBackend {
        MastodonBackend(http: stub, configuration: .placeholder, clients: InMemorySecretStore(), pause: { _ in })
    }
    let account = Fixture.mastodonAccount()
    let link = url("https://home.example/@dana/111")

    func search(_ statuses: JSON) async {
        await stub.route("GET https://home.example/api/v2/search", .json(["statuses": statuses, "accounts": []]))
    }

    let status: JSON = [
        "id": "111",
        "uri": "https://home.example/users/dana/statuses/111",
        "url": "https://home.example/@dana/111",
        "content": "<p>Hello <b>world</b></p>",
        "created_at": "2026-11-17T10:00:00Z",
        "visibility": "unlisted",
        "account": [
            "id": "9", "acct": "dana", "username": "dana", "display_name": "Dana",
            "uri": "https://home.example/users/dana",
        ],
    ]

    @Test func resolvesAStatus() async throws {
        await search([status])
        let target = try await backend.resolve(link, session: session(account))
        #expect(target.extras["statusId"] == "111")
        #expect(target.extras["accountId"] == "9")
        #expect(target.excerpt == "Hello world")
        #expect(target.mention == "@dana@home.example")
        #expect(target.visibility == .unlisted)
        let sent = await stub.calls(to: "/api/v2/search")
        #expect(sent.first?.headers["Authorization"] == "Bearer t1")
    }

    @Test func refusesAnObjectFromAnotherOrigin() async throws {
        await search([status])
        let thrown = await problem { try await backend.resolve(url("https://other.example/@dana/111"), session: session(account)) }
        #expect(thrown != nil)
    }

    @Test func reportsAnEmptySearch() async throws {
        await search([])
        let thrown = await problem { try await backend.resolve(link, session: session(account)) }
        #expect(thrown != nil)
    }

    @Test(arguments: [
        (Action.like, "favourite", "unfavourite"),
        (.repost, "reblog", "unreblog"),
        (.bookmark, "bookmark", "unbookmark"),
    ])
    func actsAndUndoes(action: Action, path: String, undoPath: String) async throws {
        await stub.route("POST https://home.example/api/v1/statuses/111/\(path)", .json([:]))
        await stub.route("POST https://home.example/api/v1/statuses/111/\(undoPath)", .json([:]))
        await search([status])
        let s = session(account)
        let target = try await backend.resolve(link, session: s)
        let result = try await backend.act(action, on: target, session: s)
        #expect(result.undoable)
        try await backend.undo(result, session: s)
        #expect(await stub.calls(to: "/api/v1/statuses/111/\(path)").count == 1)
        #expect(await stub.calls(to: "/api/v1/statuses/111/\(undoPath)").count == 1)
    }

    @Test func followNeedsAVerifiedAuthor() async throws {
        let target = Target(id: "https://home.example/users/dana", isActor: true, extras: ["accountId": "9"])
        let thrown = await problem { try await backend.act(.follow, on: target, session: session(account)) }
        #expect(thrown != nil)
    }

    @Test func renewsOnceOn401() async throws {
        let counter = Counter()
        await stub.route("POST https://home.example/api/v1/statuses/111/favourite") { request in
            request.headers["Authorization"] == "Bearer t2" ? .json([:]) : .status(401)
        }
        let s = session(account) {
            await counter.bump()
            return Credentials(token: "t2")
        }
        let target = Target(id: "x", author: "https://home.example/users/dana", extras: ["statusId": "111"])
        _ = try await backend.act(.like, on: target, session: s)
        #expect(await counter.value == 1)
    }

    @Test func restrictedRepliesMentionTheAuthor() {
        let reply = Target(id: "x", author: "a", mention: "@dana@home.example", visibility: .private)
        #expect(backend.composeText("Thanks", reply: reply, visibility: nil) == "@dana@home.example Thanks")
        #expect(backend.composeText("@dana@home.example Thanks", reply: reply, visibility: nil) == "@dana@home.example Thanks")
        #expect(backend.composeText("Thanks", reply: reply, visibility: .public) == "Thanks")
    }

    @Test func listsAnOutboxPage() async throws {
        await stub.route(
            "GET https://home.example/api/v1/accounts/9/statuses",
            .json([["id": "5", "uri": "https://home.example/users/dana/statuses/5", "content": "<p>Hi</p>", "created_at": "2026-11-17T10:00:00Z"]])
        )
        let target = Target(id: "x", outbox: "9")
        let page = try await backend.outbox(of: target, cursor: nil, session: session(account))
        #expect(page.items.map(\.excerpt) == ["Hi"])
        #expect(page.next == nil)
    }

    @Test func composesWithAnIdempotencyKey() async throws {
        await stub.route(
            "POST https://home.example/api/v1/statuses",
            .json(["id": "7", "uri": "https://home.example/users/me/statuses/7"])
        )
        var draft = Draft(text: "Hello")
        draft.idempotencyKey = "key-1"
        let result = try await backend.compose(draft, session: session(account))
        #expect(!result.undoable)
        let sent = await stub.calls(to: "/api/v1/statuses")
        #expect(sent.first?.headers["Idempotency-Key"] == "key-1")
    }
}

actor Counter {
    private(set) var value = 0
    func bump() { value += 1 }
}
