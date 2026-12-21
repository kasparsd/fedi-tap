import Foundation
import Testing

@testable import FediTapKit

private let handle = "@dana@social.example"

@Suite("Mentions")
struct MentionTests {
    @Test func theToggleRoundTripsTheLeadingHandleWithoutChangingTheText() {
        let draft = "  Hello!\n\nSecond paragraph."
        let added = toggleMention(draft, handle: handle)
        #expect(added == "\(handle) \(draft)")
        #expect(leadsWithMention(added, handle: handle))
        #expect(toggleMention(added, handle: handle) == draft)
        #expect(!leadsWithMention("\(handle).net Hello", handle: handle))
    }

    @Test func findsTheExactRecipientAnywhereButNotInAnAddressOrLongerHandle() {
        #expect(hasMention("Hello, \(handle.uppercased()).", handle: handle))
        #expect(!hasMention("mail\(handle) or https://example.net/?q=\(handle)", handle: handle))
        #expect(!hasMention("\(handle).net", handle: handle))
        #expect(hasMention("\(handle) hi", handle: handle))
        #expect(hasMention("Hi \(handle).", handle: handle))
        #expect(!hasMention("Hi \(handle)-x", handle: handle))
        #expect(!hasMention("anything", handle: ""))
    }
}

@Suite("withLink")
struct WithLinkTests {
    @Test func makesALinkTheWholeOfAnEmptyDraft() {
        #expect(withLink("", link: "https://blog.example/a") == "https://blog.example/a\n\n")
        #expect(withLink("  \n", link: "https://blog.example/a") == "https://blog.example/a\n\n")
    }

    @Test func keepsWhatWasWrittenAboveTheLink() {
        #expect(withLink("Worth a read  \n", link: "https://blog.example/a") == "Worth a read\n\nhttps://blog.example/a\n\n")
    }
}

@Suite("Languages")
struct LanguageTests {
    @Test func offersISOCodesWithNamesSorted() {
        let locale = Locale(identifier: "en")
        let options = languageOptions(locale: locale)
        #expect(options.first { $0.code == "lv" }?.name == "Latvian")
        let names = options.map(\.name)
        #expect(names == names.sorted { $0.compare($1, locale: locale) == .orderedAscending })
        #expect(options.count == composerLanguages.count)
    }

    @Test func knowsWhichCodesItOffers() {
        #expect(knownLanguage("en"))
        #expect(!knownLanguage("eng"))
        #expect(!knownLanguage(""))
    }
}

@Suite("Visibility rules")
struct VisibilityRuleTests {
    private let all = Visibility.allCases

    @Test func usableKeepsWhatWasChosenWhenItCanBeSent() {
        #expect(usableVisibility(.private, allowed: all, fallback: .public) == .private)
    }

    @Test func usableNarrowsNeverWidensWhileSomethingNarrowEnoughCanBeSent() {
        #expect(usableVisibility(.unlisted, allowed: [.public, .private], fallback: .public) == .private)
    }

    @Test func usableFallsBackOnlyWhenNothingWasChosen() {
        #expect(usableVisibility(nil, allowed: all, fallback: .public) == .public)
        #expect(Visibility(rawValue: "nonsense") == nil)
    }

    @Test func usableGivesNothingRatherThanShowAPostToMorePeopleThanWereChosen() {
        #expect(usableVisibility(.direct, allowed: [.public, .unlisted, .private], fallback: .public) == nil)
        #expect(usableVisibility(.private, allowed: [.public], fallback: .public) == nil)
    }

    @Test func replyChoicesOfferThePostsVisibilityAndNarrower() {
        let api: [Visibility] = [.public, .unlisted, .private]
        #expect(replyChoices(post: .unlisted, fallback: .unlisted, allowed: api) == [.unlisted, .private])
        #expect(replyChoices(post: .public, fallback: .private, allowed: api) == [.public, .unlisted, .private])
        #expect(replyChoices(post: .direct, fallback: .direct, allowed: api) == [.direct])
    }

    @Test func stricterPicksTheNarrowerOfThePostsAndTheAccountsOwn() {
        #expect(stricterVisibility(.public, .private) == .private)
        #expect(stricterVisibility(.private, .public) == .private)
        #expect(stricterVisibility(.unlisted, .unlisted) == .unlisted)
        #expect(stricterVisibility(.direct, .public) == .direct)
        #expect(stricterVisibility(.public, .direct) == .direct)
    }

    @Test func stricterIgnoresOneThatIsMissing() {
        #expect(stricterVisibility(.public, nil) == .public)
        #expect(stricterVisibility(nil, .private) == .private)
        #expect(stricterVisibility(nil, nil) == nil)
    }
}

@Suite("Images")
struct ImageTests {
    private let limit = 2 * 1_048_576
    private let types = ["image/png", "image/jpeg"]

    @Test func knowsAFileThatIsTooLargeWhichCanStillBeAdded() {
        let big = ImageInfo(name: "big.png", mimeType: "image/png", byteCount: 3 * 1_048_576)
        #expect(isTooLarge(big, limit: limit))
        #expect(kindProblem(big, types: types) == nil)
        #expect(!isTooLarge(ImageInfo(name: "ok.png", mimeType: "image/png", byteCount: limit), limit: limit))
        #expect(!isTooLarge(big, limit: nil))
    }

    @Test func namesAKindTheServerDoesntTake() {
        let heic = ImageInfo(name: "a.heic", mimeType: "image/heic", byteCount: 100)
        #expect(kindProblem(heic, types: types) == "a.heic is a HEIC image, which your server doesn’t take.")
    }

    @Test func letsAKindThroughWhenItIsTakenUnknownOrTheServerStatedNothing() {
        #expect(kindProblem(ImageInfo(name: "ok.png", mimeType: "image/png", byteCount: 100), types: types) == nil)
        #expect(kindProblem(ImageInfo(name: "a.heic", mimeType: "image/heic", byteCount: 100), types: nil) == nil)
        #expect(kindProblem(ImageInfo(name: "x", mimeType: "", byteCount: 100), types: types) == nil)
    }

    @Test func acceptsImagesOnly() {
        #expect(isImage(mimeType: "image/png"))
        #expect(!isImage(mimeType: "application/pdf"))
        #expect(!isImage(mimeType: nil))
    }

    @Test func writesSizesInMegabytes() {
        #expect(megabytes(2 * 1_048_576) == "2 MB")
        #expect(megabytes(1_572_864) == "1.5 MB")
    }
}
