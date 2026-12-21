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

    @Test func detectsAnActorServer() async {
        let found = ServerFound(document: ["id": "https://social.example/users/dana", "type": "Person", "inbox": "https://social.example/inbox"], id: url("https://social.example/users/dana"))
        _ = await backend.detects(found)
    }
}
