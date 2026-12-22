import Foundation
import Testing

@testable import FediTapKit

private let home = "https://home.example"
private let actorID = url("\(home)/users/me")

@Suite("detect")
struct DetectTests {
    @Test func usesTheActivityPubAPIWhenTheProfileAdvertisesItWithoutProbing() async throws {
        let stub = StubHTTPClient()
        let found = ServerFound(document: ["endpoints": ["proxyUrl": "\(home)/proxy"]], id: actorID)
        #expect(try await registry(stub).detect(found).type == "activitypub")
        #expect(await stub.calls.isEmpty)
    }

    @Test func fallsBackToAMastodonAPIWhenTheInstanceAnswers() async throws {
        let stub = StubHTTPClient(["GET \(home)/api/v1/instance": .json(["version": "4.3.0"])])
        let found = ServerFound(document: ["outbox": "\(home)/outbox"], id: actorID)
        #expect(try await registry(stub).detect(found).type == "mastodon")
        #expect(await stub.calls.first?.url.absoluteString == "\(home)/api/v1/instance")
    }

    @Test func triesTheActivityPubAPIFirstForAServerNamedWithoutAnAccount() async throws {
        let stub = StubHTTPClient([
            "GET \(home)/.well-known/oauth-authorization-server": .json(["client_id_metadata_document_supported": true]),
            "GET \(home)/api/v1/instance": .json(["version": "WordPress/7, EMA/1"]),
        ])
        let found = ServerFound(id: url(home), serverOnly: true)
        #expect(try await registry(stub).detect(found).type == "activitypub")
        #expect(await stub.calls.map(\.url.path) == ["/.well-known/oauth-authorization-server"])
    }

    @Test func goesOnToAMastodonAPIForAServerNamedAloneThatHasNoActivityPubAPI() async throws {
        let stub = StubHTTPClient([
            "GET \(home)/.well-known/oauth-authorization-server": .json(["issuer": .string(home)]),
            "GET \(home)/api/v1/instance": .json(["version": "4.3.0"]),
        ])
        #expect(try await registry(stub).detect(ServerFound(id: url(home), serverOnly: true)).type == "mastodon")
    }

    @Test func doesNotReadTheMetadataWhenAnAccountWasGiven() async throws {
        let stub = StubHTTPClient([
            "GET \(home)/.well-known/oauth-authorization-server": .json(["client_id_metadata_document_supported": true]),
            "GET \(home)/api/v1/instance": .json(["version": "4.3.0"]),
        ])
        let found = ServerFound(document: ["outbox": "\(home)/outbox"], id: actorID)
        #expect(try await registry(stub).detect(found).type == "mastodon")
        #expect(await stub.calls.map(\.url.path) == ["/api/v1/instance"])
    }

    @Test(arguments: [nil, StubReply.json(["nothing": true]), StubReply.json([:], status: 500)])
    func saysTheServerIsntSupportedWhenNothingAnswers(_ answer: StubReply?) async {
        let stub = StubHTTPClient(answer.map { ["GET \(home)/api/v1/instance": $0] } ?? [:])
        let failure = await problem { try await registry(stub).detect(ServerFound(document: [:], id: actorID)) }
        #expect(failure?.kind == .unsupportedServer)
        #expect(failure?.title == "Server not supported")
    }

    @Test func ignoresAnAnswerFromADifferentOrigin() async {
        let stub = StubHTTPClient([
            "GET \(home)/api/v1/instance": StubReply.json(["version": "4.3.0"]).with(url: "https://other.example/api/v1/instance"),
        ])
        let failure = await problem { try await registry(stub).detect(ServerFound(document: [:], id: actorID)) }
        #expect(failure?.kind == .unsupportedServer)
    }
}

extension StubReply {
    func with(url address: String) -> StubReply {
        var reply = self
        reply.url = URL(string: address)
        return reply
    }
}

@Suite("backend lookup")
struct BackendLookupTests {
    @Test func picksTheBackendByAccountTypeAndKnowsNoOther() {
        let registry = registry(StubHTTPClient())
        #expect(registry.backend(for: Fixture.mastodonAccount())?.type == "mastodon")
        #expect(registry.backend(for: Fixture.activityPubAccount())?.type == "activitypub")
        #expect(registry.backend(for: Account(id: "did:plc:x", backend: "atproto", handle: "@a.test"))?.type == "atproto")
        #expect(registry.backend(for: Account(id: "x", backend: "unknown", handle: "x")) == nil)
        #expect(registry.backend(for: nil) == nil)
    }

    @Test func theRegistryIsOrderedAndTheOnlyPlaceThatListsBackends() {
        #expect(registry(StubHTTPClient()).backends.map(\.type) == ["atproto", "activitypub", "mastodon"])
    }

    @Test func offersBookmarksAndImagesThroughTheMastodonAPIOnly() {
        let registry = registry(StubHTTPClient())
        #expect(registry.can(Fixture.mastodonAccount(), .bookmark))
        #expect(registry.capabilities(for: Fixture.mastodonAccount())?.canAttachImages == true)
        #expect(!registry.can(Fixture.activityPubAccount(), .bookmark))
        #expect(registry.capabilities(for: Fixture.activityPubAccount())?.canAttachImages == false)
        #expect(!registry.can(Account(id: "did:plc:x", backend: "atproto", handle: "@a.test"), .bookmark))
        #expect(!registry.can(nil, .bookmark))
        #expect(!registry.can(Account(id: "x", backend: "unknown", handle: "x"), .like))
    }
}

@Suite("previewLink")
struct PreviewLinkTests {
    @Test func readsABlueskyLinkThroughTheAtprotoBackendNotAsActivityPub() async {
        let stub = StubHTTPClient()
        let failure = await problem { try await registry(stub).previewLink(url("https://bsky.app/profile/bsky.app")) }
        // The atproto backend is a skeleton: it says so, and nothing was asked of any other network.
        #expect(failure?.title == "Not Available Yet")
        #expect(await stub.calls.isEmpty)
    }

    @Test func readsAnyOtherHTTPSLinkAsActivityPub() async throws {
        let stub = StubHTTPClient([
            "GET \(home)/notes/1": .json(["id": "\(home)/notes/1", "type": "Note", "attributedTo": "\(home)/users/me"]),
            "GET \(home)/users/me": .json(["id": "\(home)/users/me", "type": "Person", "name": "Me"]),
        ])
        let target = try await registry(stub).previewLink(url("\(home)/notes/1"))
        #expect(target.id == "\(home)/notes/1")
        #expect(target.name == "Me")
    }

    @Test func refusesAnAddressNoBackendClaims() async {
        let failure = await problem { try await registry(StubHTTPClient()).previewLink(url("http://home.example/notes/1")) }
        #expect(failure != nil)
    }

    @Test func reportsTheClaimantsFailureForAPageNoOneKnows() async {
        let failure = await problem { try await registry(StubHTTPClient()).previewLink(url("\(home)/blog/hello")) }
        #expect(failure?.title == "Couldn’t open this link")
    }

    @Test func asksTheOtherBackendsWhatAPageSaysAboutItself() async throws {
        let did = "did:plc:aaaaaaaaaaaaaaaaaaaaaaaa"
        let page = "<head><meta name=\"at:alternate\" content=\"at://\(did)/app.bsky.feed.post/3kpostaaaaaaa\"></head>"
        let stub = StubHTTPClient(["GET https://blog.example/hello": .text(page)])
        let target = try await registry(stub).previewLink(url("https://blog.example/hello"))
        #expect(target.id == "at://\(did)/app.bsky.feed.post/3kpostaaaaaaa")
        #expect(target.link?.absoluteString == "https://blog.example/hello")
    }
}

@Suite("openLink")
struct OpenLinkTests {
    private let shared = url("https://www.site.example/post")
    private let canonical = url("https://site.example/post")
    private let missing = Problem.linkNotFound("https://www.site.example/post")

    private func target(_ link: URL) -> Target { Target(id: link.absoluteString) }

    @Test func returnsWhatTheServerOpenedWithoutAskingTheLink() async throws {
        let result = try await openLink(shared, resolve: { target($0) }, canonicalOf: { _ in Issue.record("asked"); return nil })
        #expect(result.id == shared.absoluteString)
    }

    @Test func retriesWithTheAddressTheLinkNamesItselfBy() async throws {
        let result = try await openLink(
            shared,
            resolve: { link in
                if link == shared { throw missing }
                return target(link)
            },
            canonicalOf: { _ in canonical }
        )
        #expect(result.id == canonical.absoluteString)
    }

    @Test func reportsTheFirstFailureWhenTheLinkNamesItselfTheSameOrCantBeRead() async {
        let first = await problem { try await openLink(shared, resolve: { _ in throw missing }, canonicalOf: { _ in shared }) }
        #expect(first == missing)
        let second = await problem { try await openLink(shared, resolve: { _ in throw missing }, canonicalOf: { _ in nil }) }
        #expect(second == missing)
    }

    @Test func reportsTheFirstFailureWhenTheServerFailsOnTheNamedAddressToo() async {
        let other = Problem(title: "Other", message: "Also failed.")
        let failure = await problem {
            try await openLink(
                shared,
                resolve: { link in throw link == shared ? missing : other },
                canonicalOf: { _ in canonical }
            )
        }
        #expect(failure == missing)
    }

    @Test func doesNotLookFurtherWhenTheSessionEnded() async {
        let ended = Problem.sessionEnded(handle: "me@home.example")
        let failure = await problem { try await openLink(shared, resolve: { _ in throw ended }, canonicalOf: { _ in Issue.record("asked"); return canonical }) }
        #expect(failure == ended)
    }

    @Test func doesNotLookFurtherWhenTheLookupWasCancelled() async {
        do {
            _ = try await openLink(shared, resolve: { _ in throw CancellationError() }, canonicalOf: { _ in Issue.record("asked"); return canonical })
            Issue.record("expected a throw")
        } catch {
            #expect(error is CancellationError)
        }
    }

    @Test func theRegistryOpensThroughTheAccountsBackendAndTriesTheCanonicalAddress() async throws {
        let account = Fixture.activityPubAccount()
        let note = "https://site.example/post"
        let object: JSON = ["id": .string(note), "type": "Note", "attributedTo": "https://site.example/users/a", "content": "Hi"]
        let stub = StubHTTPClient([
            "POST \(home)/proxy": .json([:], status: 404),
            "GET https://www.site.example/post": .json(["id": .string(note), "type": "Note", "attributedTo": "https://site.example/users/a", "url": "https://www.site.example/post"]),
        ])
        await stub.route("POST \(home)/proxy") { request in
            switch request.formValue("id") {
            case note: .json(object)
            case "https://site.example/users/a": .json(["id": "https://site.example/users/a", "type": "Person", "preferredUsername": "a"])
            default: .status(404)
            }
        }
        let opened = try await registry(stub).openLink(url("https://www.site.example/post"), session: session(account))
        #expect(opened.id == note)
        #expect(opened.excerpt == "Hi")
    }
}
