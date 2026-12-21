import Foundation
import Testing

@testable import FediTapKit

@Suite("headTags")
struct HeadTagsTests {
    @Test func readsAttributesInEitherQuote() {
        let tags = headTags(#"<meta name="a" content='b'><link rel="alternate" type="application/activity+json" href="/x">"#)
        #expect(tags[0] == HeadTag(tag: "meta", attributes: ["name": "a", "content": "b"]))
        #expect(tags[1]["href"] == "/x")
    }

    @Test func isCaseInsensitiveAndToleratesExtraSpaceAndUnrelatedTags() {
        let tags = headTags(#"<P>x</P><LINK REL = "Alternate" HREF ="/a"><meta><script src="y"></script>"#)
        #expect(tags.count == 2)
        #expect(tags[0].hasRel("alternate"))
        #expect(tags[0]["rel"] == "Alternate")
        #expect(tags[1].attributes.isEmpty)
    }

    @Test func relIsASpaceSeparatedListOfLowerCaseWords() {
        let tag = HeadTag(tag: "link", attributes: ["rel": "me ALTERNATE"])
        #expect(tag.hasRel("alternate") && tag.hasRel("me"))
        #expect(!tag.hasRel("canonical"))
        #expect(!HeadTag(tag: "meta", attributes: ["rel": "alternate"]).hasRel("alternate"))
    }

    @Test func decodesCharacterReferencesInValues() {
        #expect(headTags(#"<meta name="n" content="a &amp; b">"#)[0]["content"] == "a & b")
    }

    @Test func readsAPageHeadOnly() async throws {
        let html = "<html><head><title>t</title><link rel=\"alternate\" type=\"application/activity+json\" href=\"/ap/1\"></head><body><meta name=\"late\" content=\"x\"></body></html>"
        let stub = StubHTTPClient(["GET https://blog.example/post": .text(html)])
        let read = try #require(await readPage(url("https://blog.example/post"), http: stub))
        #expect(read.tags.count == 1)
        #expect(await stub.calls[0].header("accept") == "text/html")
    }

    @Test func readsNothingFromAPageThatIsntHTMLIsAnErrorOrNotHTTPS() async {
        let stub = StubHTTPClient([
            "GET https://blog.example/json": .json([:]),
            "GET https://blog.example/gone": .text("<head></head>", status: 404),
            "GET https://blog.example/down": .failing(.failed("x")),
        ])
        for link in ["https://blog.example/json", "https://blog.example/gone", "https://blog.example/down", "http://blog.example/x"] {
            #expect(await readPage(url(link), http: stub) == nil)
        }
    }
}

@Suite("page links")
struct PageLinkTests {
    private let page = url("https://blog.example/post/")

    @Test func readsTheObjectAPageNamesRelativeToThePage() {
        let tags = headTags(#"<link rel="alternate" type="application/activity+json" href="/ap/post/1">"#)
        #expect(PageLinks.alternate(in: tags, page: page)?.absoluteString == "https://blog.example/ap/post/1")
        let ld = headTags(#"<link rel="alternate" type='application/ld+json; profile="https://www.w3.org/ns/activitystreams"' href="https://social.example/n/1">"#)
        #expect(PageLinks.alternate(in: ld, page: page)?.absoluteString == "https://social.example/n/1")
    }

    @Test func ignoresOtherAlternatesAndPagesThatNameNone() {
        #expect(PageLinks.alternate(in: headTags(#"<link rel="alternate" type="application/rss+xml" href="/feed">"#), page: page) == nil)
        #expect(PageLinks.alternate(in: [], page: page) == nil)
        #expect(PageLinks.alternate(in: headTags(#"<link rel="alternate" type="application/activity+json">"#), page: page) == nil)
    }

    @Test func readsTheAccountsAPageCreditsAsItsAuthors() {
        let tags = headTags(#"""
        <meta name="fediverse:creator" content="@dana@social.example">
        <meta name="Fediverse:Creator" content=" dana@social.example ">
        <meta name="fediverse:creator" content="@sam@other.example">
        <meta name="fediverse:creator" content="not a handle">
        <meta name="author" content="@x@y.example">
        """#)
        #expect(PageLinks.creators(in: tags).map(\.handle) == ["dana@social.example", "sam@other.example"])
    }
}
