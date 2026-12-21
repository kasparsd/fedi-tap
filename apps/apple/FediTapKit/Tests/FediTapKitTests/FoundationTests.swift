import Foundation
import Testing

@testable import FediTapKit

@Suite("JSON")
struct JSONTests {
    @Test func readsTolerantly() {
        let value: JSON = ["a": [["b": "c"]], "n": 3, "t": true]
        #expect(value["a"][0]["b"].string == "c")
        #expect(value["a"][1]["b"].string == nil)
        #expect(value["missing"]["deeper"][4].isNull)
        #expect(value["n"].int == 3)
        #expect(value["t"].bool == true)
        #expect(JSON.string("x")["y"].isNull)
    }

    @Test func roundTrips() throws {
        let value: JSON = ["s": "text", "n": 1.5, "i": 2, "l": [1, "two", nil], "o": ["k": false]]
        #expect(JSON.parse(value.data()) == value)
        #expect(JSON.parse("not json") == nil)
        #expect(JSON.parse("{\"id\": 12}")?["id"].int == 12)
    }

    @Test func listTreatsASingleValueAsOne() {
        #expect(JSON.string("a").list == ["a"])
        #expect(JSON.null.list.isEmpty)
        #expect(JSON.array(["a", "b"]).list.count == 2)
    }
}

@Suite("Models")
struct ModelTests {
    @Test func accountAndTargetRoundTripThroughCodable() throws {
        let account = Fixture.activityPubAccount()
        let target = Target(id: "at://did:plc:aaaaaaaaaaaaaaaaaaaaaaaa/app.bsky.feed.post/3k", extras: ["cid": "bafy"])
        let encoder = JSONEncoder()
        let decoder = JSONDecoder()
        #expect(try decoder.decode(Account.self, from: encoder.encode(account)) == account)
        let decoded = try decoder.decode(Target.self, from: encoder.encode(target))
        #expect(decoded == target)
        #expect(decoded.cid == "bafy")
        #expect(decoded.page == nil)
    }

    @Test func targetPageIsTheLinkElseAnHTTPSID() {
        #expect(Target(id: "https://a.example/1").page?.absoluteString == "https://a.example/1")
        #expect(Target(id: "https://a.example/1", link: url("https://a.example/@x/1")).page?.absoluteString == "https://a.example/@x/1")
        #expect(Target(id: "at://did:plc:x/app.bsky.feed.post/1").page == nil)
    }

    @Test func capabilitiesCountByTheirRule() {
        let mastodon = Capabilities(actions: [.like], visibilities: [.public], characterLimit: 10, counting: .standard)
        #expect(mastodon.count("See https://example.com/a/very/long/path") == 27)
        #expect(mastodon.overLimit("12345678901") == 1)
        #expect(mastodon.overLimit("1234567890") == nil)
        let graphemes = Capabilities(actions: [], visibilities: [.public], characterLimit: 300, counting: .graphemes)
        #expect(graphemes.count("https://example.com/a/long/address") == 34)
        let none = Capabilities(actions: [], visibilities: [.public])
        #expect(none.overLimit(String(repeating: "x", count: 10_000)) == nil)
    }

    @Test func credentialsKnowWhenTheyAreExpiring() {
        let now = Date(timeIntervalSince1970: 1_000_000)
        #expect(!Credentials(token: "a").isExpiring(now: now))
        #expect(Credentials(token: "a", refreshToken: "r", expires: now.addingTimeInterval(30)).isExpiring(now: now))
        #expect(!Credentials(token: "a", refreshToken: "r", expires: now.addingTimeInterval(120)).isExpiring(now: now))
    }

    @Test func actionsUseTitleCaseStatuses() {
        #expect(Action.like.failed == "Couldn’t Like")
        #expect(Action.reply.sent == "Reply Sent")
        #expect(Action.follow.done == "Follow Requested")
        #expect(Action.reply.done == nil)
        #expect(Action.bookmark.isToggle && !Action.post.isToggle)
    }

    @Test func activityKeyIsKeyedByTheAuthorForAFollow() {
        let post = Target(id: "https://social.example/notes/1", author: "https://social.example/users/dana")
        #expect(activityKey(accountID: "me", target: post, action: .follow) == "me https://social.example/users/dana follow")
        #expect(activityKey(accountID: "me", target: post, action: .like) == "me https://social.example/notes/1 like")
    }

    @Test func visibilityIsOrderedWidestFirst() {
        #expect(Visibility.allCases == [.public, .unlisted, .private, .direct])
        #expect(Visibility.private.narrowness > Visibility.unlisted.narrowness)
    }
}
