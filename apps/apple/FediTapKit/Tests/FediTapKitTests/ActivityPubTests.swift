import Foundation
import Testing

@testable import FediTapKit

@Suite("ActivityPub backend")
struct ActivityPubTests {
    let stub = StubHTTPClient()
    var backend: ActivityPubBackend { ActivityPubBackend(http: stub, configuration: .placeholder) }

    let note: JSON = [
        "id": "https://social.example/notes/1",
        "type": "Note",
        "content": "<p>Hello <b>there</b></p>",
        "attributedTo": "https://social.example/users/dana",
        "published": "2026-11-17T10:00:00Z",
        "url": "https://social.example/@dana/1",
    ]

    @Test func claimsAnyHTTPSLink() {
        #expect(backend.claims(url("https://social.example/@dana/1")))
        #expect(!backend.claims(url("http://social.example/@dana/1")))
    }

    @Test func capabilitiesFollowTheAccount() {
        let caps = backend.capabilities(for: Fixture.activityPubAccount())
        #expect(caps.can(.like))
        #expect(!caps.can(.bookmark))
    }

    @Test func validNeedsHTTPSAddresses() {
        #expect(backend.valid(Fixture.activityPubAccount()))
        var broken = Fixture.activityPubAccount()
        broken.details["proxy"] = "http://home.example/proxy"
        #expect(!backend.valid(broken))
    }

    @Test func discoveryFindsTheHeadAlternate() {
        let tags = headTags(#"<link rel="alternate" type="application/activity+json" href="/notes/1"><meta name="fediverse:creator" content="@dana@social.example">"#)
        #expect(PageLinks.alternate(in: tags, page: url("https://social.example/@dana/1"))?.absoluteString == "https://social.example/notes/1")
        #expect(PageLinks.creators(in: tags).count == 1)
    }

    @Test func detectsAServerWhoseActorAdvertisesTheClientAPI() async {
        let found = ServerFound(
            document: ["id": "https://social.example/users/dana", "type": "Person", "endpoints": ["proxyUrl": "https://social.example/proxy"]],
            id: url("https://social.example/users/dana")
        )
        #expect(await backend.detects(found))
        // An actor that names the API needs no metadata request.
        #expect(await stub.calls.isEmpty)
    }

    @Test func doesNotDetectAPlainActorServer() async {
        let found = ServerFound(
            document: ["id": "https://social.example/users/dana", "type": "Person", "inbox": "https://social.example/inbox"],
            id: url("https://social.example/users/dana")
        )
        #expect(await backend.detects(found) == false)
        // With an account given, the server's metadata is not asked about.
        #expect(await stub.calls.isEmpty)
    }

    @Test func detectsAServerNamedAloneByItsMetadata() async {
        let found = FediverseDiscovery.findInstance(origin: "https://social.example")
        await stub.route(
            "GET https://social.example/.well-known/oauth-authorization-server",
            .json(["client_id_metadata_document_supported": true])
        )
        #expect(await backend.detects(found ?? ServerFound(id: url("https://social.example"), serverOnly: true)))
        #expect(await stub.calls(to: "/.well-known/oauth-authorization-server").count == 1)
    }

    @Test func doesNotDetectAServerNamedAloneWhoseMetadataSaysNothing() async {
        let found = ServerFound(id: url("https://social.example"), serverOnly: true)
        await stub.route("GET https://social.example/.well-known/oauth-authorization-server", .json(["issuer": "https://social.example"]))
        #expect(await backend.detects(found) == false)
    }
}
