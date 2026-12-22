import Foundation
import Testing

@testable import FediTapKit

@Suite("atproto skeleton")
struct ATProtoTests {
    let backend = ATProtoBackend(http: StubHTTPClient())
    let did = "did:plc:abcdefghijklmnopqrstuvwx"

    @Test func parsesLinks() {
        #expect(parseAtLink("https://bsky.app/profile/Alice.Example.com") == AtLink(actor: "alice.example.com"))
        #expect(parseAtLink("https://bsky.app/profile/\(did)/post/3kabc") == AtLink(actor: did, rkey: "3kabc"))
        #expect(parseAtLink("https://bsky.app/profile/not a handle") == nil)
        #expect(parseAtLink("https://social.example/@dana") == nil)
    }

    @Test func parsesAtURIs() {
        let uri = AtURI("at://\(did)/app.bsky.feed.post/3kabc")
        #expect(uri?.rkey == "3kabc")
        #expect(uri?.collection == "app.bsky.feed.post")
        #expect(AtURI("https://example.com") == nil)
    }

    @Test func identifiers() {
        #expect(atIdentifier("@Alice.Example.com") == "alice.example.com")
        #expect(atIdentifier(did) == did)
        #expect(atIdentifier("nodots") == nil)
    }

    @Test func countsGraphemes() {
        #expect(countAtprotoPost("👨‍👩‍👧 a") == 3)
        #expect(!atprotoPostTooLong(String(repeating: "a", count: 300)))
        #expect(atprotoPostTooLong(String(repeating: "a", count: 301)))
    }

    @Test func capabilities() {
        let caps = backend.capabilities(for: Account(id: did, backend: "atproto", handle: "@alice.example.com"))
        #expect(caps.actions.contains(.like) && caps.actions.contains(.repost) && caps.actions.contains(.follow))
        #expect(!caps.actions.contains(.bookmark))
        #expect(caps.visibilities == [.public])
        #expect(caps.counting == .graphemes)
        #expect(caps.characterLimit == 300)
    }

    @Test func validAccountsHaveADID() {
        #expect(backend.valid(Account(id: did, backend: "atproto", handle: "@a.example.com")))
        #expect(!backend.valid(Account(id: "https://x.example/users/a", backend: "atproto", handle: "@a")))
    }

    @Test func claimsBlueskyLinks() {
        #expect(backend.claims(url("https://bsky.app/profile/alice.example.com/post/3kabc")))
        #expect(!backend.claims(url("https://social.example/@dana")))
    }

    @Test func networkCallsAreNotBuiltYet() async {
        let thrown = await problem {
            try await backend.act(.like, on: Target(id: "at://x"), session: session(Account(id: did, backend: "atproto", handle: "@a")))
        }
        #expect(thrown?.title == "Not Available Yet")
    }
}
