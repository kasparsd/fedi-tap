import Foundation
import Testing

@testable import FediTapKit

@Suite("cleanText")
struct CleanTextTests {
    @Test func collapsesWhitespaceAndKeepsLineBreaks() {
        #expect(cleanText("  a \t b \n\n  c  ", limit: 100) == "a b\nc")
    }

    @Test func removesControlBidirectionalAndZeroWidthCharacters() {
        #expect(cleanText("a\u{0000}b\u{202E}c\u{200B}d\u{2066}e\u{FEFF}f\u{0007}", limit: 100) == "abcdef")
    }

    @Test func keepsJoinersThatEmojiAndScriptsNeed() {
        #expect(cleanText("👩\u{200D}👩\u{200D}👧", limit: 100) == "👩\u{200D}👩\u{200D}👧")
    }

    @Test func leavesTextWithinTheLimitAlone() {
        #expect(cleanText("12345", limit: 5) == "12345")
    }

    @Test func cutsToTheLimitIncludingTheEllipsisAtAWordWhenOneIsNear() {
        let out = cleanText("one two three four five six", limit: 20)
        #expect(out == "one two three four…")
        #expect(out.unicodeScalars.count <= 20)
    }

    @Test func cutsALongUnbrokenRunAtTheLimit() {
        #expect(cleanText(String(repeating: "x", count: 50), limit: 10) == String(repeating: "x", count: 9) + "…")
    }

    @Test func neverSplitsAnEmoji() {
        #expect(cleanText(String(repeating: "😀", count: 30), limit: 10) == String(repeating: "😀", count: 9) + "…")
    }

    @Test func returnsAnEmptyStringForNothing() {
        #expect(cleanText(nil, limit: 10) == "")
        #expect(cleanText("\u{200B}\u{202E}", limit: 10) == "")
    }

    @Test func normalisesToComposedForm() {
        #expect(cleanText("e\u{0301}", limit: 10) == "é")
    }
}

@Suite("plainText")
struct PlainTextTests {
    @Test func dropsTagsAndKeepsText() {
        #expect(plainText(html: "<p>Here’s <b>how</b> I think</p>", limit: 100) == "Here’s how I think")
    }

    @Test func turnsParagraphEndsAndBreaksIntoNewlines() {
        #expect(plainText(html: "<p>One</p><p>Two<br>Three<br/>Four</p>", limit: 100) == "One\nTwo\nThree\nFour")
    }

    @Test func dropsScriptStyleAndSimilarWithTheirContents() {
        let html = "<p>Hi</p><script>alert('x')</script><style>p{color:red}</style><svg><text>no</text></svg>Bye"
        #expect(plainText(html: html, limit: 100) == "Hi\nBye")
    }

    @Test func decodesCharacterReferences() {
        #expect(plainText(html: "a &amp; b &lt;c&gt; &#8217; &#x1F600; &unknown; &", limit: 100) == "a & b <c> ’ 😀 &unknown; &")
    }

    @Test func skipsCommentsAndToleratesBrokenMarkup() {
        #expect(plainText(html: "a<!-- hidden -->b<p", limit: 100) == "ab")
        #expect(plainText(html: "x < y", limit: 100) == "x")
    }

    @Test func cutsToTheLimit() {
        #expect(plainText(html: "<p>\(String(repeating: "x", count: 50))</p>", limit: 10) == String(repeating: "x", count: 9) + "…")
    }

    @Test func returnsNothingForNothing() {
        #expect(plainText(html: nil, limit: 10) == "")
    }
}

@Suite("shortDate")
struct ShortDateTests {
    private let utc = TimeZone(identifier: "UTC") ?? .current

    @Test func formatsADate() {
        #expect(shortDate("2026-11-17T09:30:00Z", timeZone: utc) == "Nov 17, 2026")
        #expect(shortDate("2026-12-15T16:40:00+00:00", timeZone: utc) == "Dec 15, 2026")
        #expect(shortDate("2026-11-17T09:30:00.123Z", timeZone: utc) == "Nov 17, 2026")
        #expect(shortDate("2026-11-17", timeZone: utc) == "Nov 17, 2026")
    }

    @Test func isEmptyWhenTheValueIsNotADate() {
        #expect(shortDate("yesterday") == "")
        #expect(shortDate(nil) == "")
    }
}

@Suite("countCharacters")
struct CountCharactersTests {
    @Test func countsWhatAPersonSeesAsOneCharacterAsOne() {
        #expect(countCharacters("Hello") == 5)
        #expect(countCharacters("😀😀") == 2)
        #expect(countCharacters("  padded  ") == 6)
        // A base letter and a combining accent, and an emoji of several code points, are one each.
        #expect(countCharacters(String(repeating: "e\u{0301}", count: 300)) == 300)
        #expect(countCharacters("👨‍👩‍👧") == 1)
        #expect(countCharacters("🇱🇻🇱🇻") == 2)
    }

    @Test func countsEveryLinkAsTheSameLengthWhateverItsOwn() {
        #expect(countCharacters("See https://example.com/a/very/long/path?with=query#and-more") == 27)
        #expect(countCharacters("https://a.example http://b.example/x", urlLength: 10) == 21)
    }

    @Test func countsAMentionAsItsUserNameNotItsServer() {
        #expect(countCharacters("@dana@social.example hello") == 11)
        #expect(countCharacters("hi @dana and @zed@other.example") == 17)
        // An address in the middle of a word is not a mention.
        #expect(countCharacters("mail me@example.com") == 19)
    }

    @Test func countsGraphemesWithoutTheMastodonRules() {
        #expect(countGraphemes("https://example.com/a/long/address") == 34)
    }
}
