import Foundation
import Testing

@testable import FediTapKit

@Suite("sharedLink")
struct SharedLinkTests {
    private func link(url: String? = nil, text: String? = nil) -> String? {
        sharedLink(url: url, text: text)?.absoluteString
    }

    @Test func readsTheURLParameter() {
        #expect(link(url: "https://example.social/@a/1") == "https://example.social/@a/1")
    }

    @Test func findsABareLinkInText() {
        #expect(link(text: "https://example.social/@a/1") == "https://example.social/@a/1")
    }

    @Test func findsALinkWithWordsAroundIt() {
        #expect(link(text: "Look at this https://example.social/@a/1 great post") == "https://example.social/@a/1")
    }

    @Test func prefersURLOverText() {
        #expect(link(url: "https://a.example/1", text: "https://b.example/2") == "https://a.example/1")
    }

    @Test func fallsBackToTextWhenURLIsNotHTTPS() {
        #expect(link(url: "http://a.example/1", text: "https://b.example/2") == "https://b.example/2")
    }

    @Test func readsAWebPlusLinkInTheURLParameter() {
        #expect(link(url: "web+follow:example.social/@alice") == "https://example.social/@alice")
    }

    @Test func refusesPlainHTTPAndEmptyShares() {
        #expect(link(text: "http://a.example/1") == nil)
        #expect(link() == nil)
    }
}

@Suite("protocolLink")
struct ProtocolLinkTests {
    @Test(arguments: [
        "web+reply:example.social/@a/1",
        "web+reply://example.social/@a/1",
        "web+reply:https://example.social/@a/1",
        "WEB+REPLY:example.social/@a/1",
    ])
    func reads(_ value: String) {
        let link = protocolLink(value)
        #expect(link?.scheme == "web+reply")
        #expect(link?.url.absoluteString == "https://example.social/@a/1")
    }

    @Test(arguments: [
        "web+follow:http://example.social/@a",
        "web+follow:alice@example.social",
        "web+follow:",
        "web+other:example.social/@a",
        "https://example.social/@a",
    ])
    func refuses(_ value: String) {
        #expect(protocolLink(value) == nil)
    }

    @Test func refusesNothing() {
        #expect(protocolLink(nil) == nil)
    }
}

@Suite("httpsURL")
struct HTTPSURLTests {
    @Test func acceptsPlainHTTPS() {
        #expect(httpsURL("https://example.com/a?b=1")?.absoluteString == "https://example.com/a?b=1")
    }

    @Test func normalisesLikeABrowser() {
        #expect(httpsURL("https://Example.COM")?.absoluteString == "https://example.com/")
        #expect(httpsURL("https://example.com:443/x")?.absoluteString == "https://example.com/x")
        #expect(httpsURL("https://example.com:8443/x")?.origin == "https://example.com:8443")
    }

    @Test(arguments: [
        "http://example.com", "https://user:pass@example.com", "https://user@example.com",
        "javascript:alert(1)", "not a url", "", "https://", "ftp://example.com",
    ])
    func refuses(_ value: String) {
        #expect(httpsURL(value) == nil)
    }

    @Test func refusesNothing() {
        #expect(httpsURL(nil as String?) == nil)
    }
}

@Suite("homeEndpoint")
struct HomeEndpointTests {
    let origin = "https://example.com"

    @Test func acceptsAURLOnTheSameOrigin() {
        #expect(homeEndpoint("https://example.com/oauth/token", origin: origin)?.absoluteString == "https://example.com/oauth/token")
    }

    @Test func refusesAnotherOriginAFragmentOrAPortChange() {
        #expect(homeEndpoint("https://evil.example/oauth", origin: origin) == nil)
        #expect(homeEndpoint("https://example.com/oauth#x", origin: origin) == nil)
        #expect(homeEndpoint("https://example.com:8443/oauth", origin: origin) == nil)
    }
}

@Suite("parseHandle")
struct ParseHandleTests {
    @Test(arguments: ["@me@example.com", "me@example.com", "acct:me@example.com"])
    func readsEveryForm(_ value: String) {
        #expect(parseHandle(value) == ParsedHandle(handle: "me@example.com", origin: "https://example.com"))
    }

    @Test(arguments: ["me", "@me@", "me@exa mple.com", "me@example.com/path", "me@a@b"])
    func refusesAnythingElse(_ value: String) {
        #expect(parseHandle(value) == nil)
    }

    @Test func refusesNothing() {
        #expect(parseHandle(nil) == nil)
    }
}

@Suite("instanceOrigin and suggestions")
struct InstanceTests {
    @Test func acceptsADomainOrAFrontPageLink() {
        #expect(instanceOrigin("mastodon.social") == "https://mastodon.social")
        #expect(instanceOrigin(" https://Mastodon.social/ ") == "https://mastodon.social")
        #expect(instanceOrigin("https://mastodon.social") == "https://mastodon.social")
    }

    @Test(arguments: [
        "@me@mastodon.social", "me@mastodon.social", "https://mastodon.social/@me",
        "https://mastodon.social/?a=1", "http://mastodon.social", "mastodon", "mastodon.social/@me", "",
    ])
    func refusesAddressesProfileLinksAndNonsense(_ value: String) {
        #expect(instanceOrigin(value) == nil)
    }

    @Test func theServerListHoldsPlainUniqueLowerCaseDomains() {
        let names = suggestedInstanceList
        #expect(Set(names).count == names.count)
        for name in names {
            #expect(name.wholeMatch(of: #/[a-z0-9-]+(\.[a-z0-9-]+)+/#) != nil)
            #expect(instanceOrigin(name) == "https://\(name)")
        }
    }

    @Test func offersNothingForNothing() {
        #expect(suggestInstances("").isEmpty)
        #expect(suggestInstances("@you").isEmpty)
        #expect(suggestInstances("https://mast").isEmpty)
    }

    @Test func completesAServerNameMostPopularFirstPrefixesBeforeOtherMatches() {
        let found = suggestInstances("mastodon.")
        #expect(found.first == "mastodon.social")
        #expect(found.allSatisfy { $0.hasPrefix("mastodon.") })
        let inside = suggestInstances("social")
        #expect(inside.first.map { $0.hasPrefix("social.") } == true)
    }

    @Test func completesTheServerOfAFullAddressAndKeepsTheUsername() {
        let found = suggestInstances("@you@mastodon.s")
        #expect(!found.isEmpty)
        #expect(found.allSatisfy { $0.hasPrefix("@you@mastodon.s") })
        #expect(suggestInstances("you@").first == "you@\(suggestedInstanceList[0])")
    }

    @Test func stopsOfferingAServerThatIsTypedInFull() {
        #expect(!suggestInstances("mastodon.social").contains("mastodon.social"))
    }

    @Test func isLimited() {
        #expect(suggestInstances("m", limit: 3).count == 3)
    }
}
